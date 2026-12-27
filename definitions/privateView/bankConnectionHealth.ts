export type BankFailureKind =
  | "expired"
  | "revoked"
  | "account-inaccessible"
  | "permission"
  | "invalid-request"
  | "unavailable"
  | "rate-limited"
  | "unknown";

export type BankResourceHealth =
  | { status: "unchecked" }
  | { status: "succeeded"; checkedAt: string }
  | {
      status: "partial" | "failed";
      checkedAt: string;
      failure: BankFailureKind;
    };

export type BankConnectionHealthRow = {
  id: string;
  name: string;
  status: "linked" | "linking" | "expired" | "revoked" | "error" | "unknown";
  authorizationFailure: BankFailureKind | null;
  balances: BankResourceHealth;
  transactions: BankResourceHealth;
  action:
    | { kind: "reconnect"; name: string; country: string }
    | { kind: "review" }
    | null;
};

export type BankConnectionHealthView = {
  rows: BankConnectionHealthRow[];
  error: string | null;
};
