import { type NextRequest, NextResponse } from "next/server";

import { isEmailAllowed } from "@/lib/auth/allowlist";
import { createLinkingEnableBankingConnection } from "@/lib/db/enableBankingConnections";
import {
  getConnectionForReconnection,
  ReconnectionNotEligibleError
} from "@/lib/db/enableBankingConnections/reconnection";
import { getCurrentSupabaseUser } from "@/lib/supabase/currentUser";

import { createAuthorization } from "./createAuthorization";
import { getEnableBankingErrorMetadata } from "@/lib/enableBanking/client/providerErrors";
import { getPublicErrorStatus } from "./errors";
import { findAspsp } from "./findAspsp";
import { getRequiredFormValue } from "./form";
import { getCallbackUrl, redirectWithStatus } from "./redirect";

export async function handleStartRequest(request: NextRequest) {
  const requestUrl = new URL(request.url);

  const user = await getCurrentSupabaseUser();

  if (!user) {
    return redirectWithStatus(requestUrl, "login-required");
  }

  if (!isEmailAllowed(user.email)) {
    return redirectWithStatus(requestUrl, "not-allowed");
  }

  let phase = "form";
  let operation = "link";
  try {
    const formData = await request.formData();
    const bankConnectionId = formData.get("bankConnectionId");
    if (formData.has("bankConnectionId")) {
      operation = "reconnect";
      if (typeof bankConnectionId !== "string" || !bankConnectionId.trim()) {
        throw new ReconnectionNotEligibleError();
      }
    }
    const institution = {
      name: getRequiredFormValue(formData, "aspspName"),
      country: getRequiredFormValue(formData, "country")
    };
    phase = "institution-catalog";
    const aspsp = await findAspsp(institution);
    const callbackUrl = getCallbackUrl(requestUrl);
    phase = "connection-eligibility";
    const reconnectConnection =
      typeof bankConnectionId === "string" && bankConnectionId
        ? await getConnectionForReconnection({
            userId: user.id,
            bankConnectionId,
            aspsp
          })
        : undefined;
    phase = "authorization-start";
    const created = await createAuthorization({ user, aspsp, callbackUrl });

    phase = "authorization-persistence";
    await createLinkingEnableBankingConnection({
      userId: user.id,
      email: user.email ?? "",
      aspsp,
      state: created.state,
      redirectUrl: callbackUrl,
      requestedAccess: created.access,
      authorization: created.authorization,
      reconnectConnection
    });

    return NextResponse.redirect(created.authorization.url, { status: 303 });
  } catch (error) {
    const invalidForm =
      phase === "form" && !(error instanceof ReconnectionNotEligibleError);
    const status = invalidForm
      ? "wrong-request-parameters"
      : getPublicErrorStatus(error);
    console.error("Enable Banking start failed", {
      operation,
      phase,
      outcome: status,
      ...getEnableBankingErrorMetadata(error),
      ...(invalidForm ? { failure_kind: "invalid-request" } : {})
    });
    return redirectWithStatus(requestUrl, status);
  }
}
