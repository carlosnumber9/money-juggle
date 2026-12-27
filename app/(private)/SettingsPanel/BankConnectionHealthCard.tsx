"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import type {
  BankConnectionHealthRow,
  BankConnectionHealthView,
  BankFailureKind,
  BankResourceHealth
} from "@/definitions";
import { BankConnectionResume } from "../BankInstitutionCards/BankConnectionResume";
import {
  BANK_AUTHORIZATION_STARTED_EVENT,
  prepareBankAuthorizationWindow
} from "../BankInstitutionCards/bankAuthorizationWindow";

const connectionLabels = {
  linked: "Vinculada",
  linking: "Autorización en curso",
  expired: "Acceso caducado",
  revoked: "Acceso revocado",
  error: "Autorización incompleta",
  unknown: "Estado desconocido"
} satisfies Record<BankConnectionHealthRow["status"], string>;

const failureLabels = {
  expired: "Acceso caducado",
  revoked: "Acceso revocado",
  "account-inaccessible": "Cuenta inaccesible",
  permission: "Acceso denegado",
  "invalid-request": "Solicitud o configuración no válida",
  unavailable: "Proveedor o red no disponible",
  "rate-limited": "Límite temporal del banco",
  unknown: "Error sin identificar"
} satisfies Record<BankFailureKind, string>;

const checkedAtFormat = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Madrid"
});

export function BankConnectionHealthCard({
  view
}: {
  view: BankConnectionHealthView;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle id="bank-connection-health-title">
          Conexiones bancarias
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Último resultado de cada sincronización. Reconectar conserva el
          historial.
        </p>
      </CardHeader>
      <CardContent>
        {view.error ? (
          <p role="alert" className="text-sm text-destructive">
            {view.error}
          </p>
        ) : view.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No hay conexiones bancarias.
          </p>
        ) : (
          <Table aria-labelledby="bank-connection-health-title">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Banco</TableHead>
                <TableHead scope="col">Conexión</TableHead>
                <TableHead scope="col">Saldos</TableHead>
                <TableHead scope="col">Movimientos</TableHead>
                <TableHead scope="col" className="text-right">
                  Acción
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {view.rows.map((row) => (
                <TableRow key={row.id}>
                  <TableHead scope="row">{row.name}</TableHead>
                  <TableCell>
                    {connectionLabels[row.status]}
                    {row.authorizationFailure && (
                      <span className="block text-xs text-muted-foreground">
                        {failureLabels[row.authorizationFailure]}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {row.status === "linked" ? (
                      <ResourceHealth health={row.balances} />
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    {row.status === "linked" ? (
                      <ResourceHealth health={row.transactions} />
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <ConnectionAction row={row} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <BankConnectionResume
          hasLinkingConnection={view.rows.some(
            (row) => row.status === "linking"
          )}
        />
      </CardContent>
    </Card>
  );
}

function ResourceHealth({ health }: { health: BankResourceHealth }) {
  if (health.status === "unchecked")
    return <span className="text-muted-foreground">Sin comprobar</span>;
  return (
    <>
      {health.status === "succeeded"
        ? "Correcto"
        : health.status === "partial"
          ? `Parcial: ${failureLabels[health.failure]}`
          : failureLabels[health.failure]}
      <time
        dateTime={health.checkedAt}
        className="block text-xs text-muted-foreground"
      >
        {checkedAtFormat.format(new Date(health.checkedAt))}
      </time>
    </>
  );
}

function ConnectionAction({ row }: { row: BankConnectionHealthRow }) {
  if (!row.action) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled
        aria-label={`Reconectar ${row.name}: no disponible para este estado`}
      >
        Reconectar
      </Button>
    );
  }
  if (row.action.kind === "review") {
    return (
      <Link
        href={`/bank-connections/${row.id}/review`}
        className="text-primary underline"
      >
        Revisar cuentas
      </Link>
    );
  }
  return (
    <form
      action="/api/bank-connections/enable-banking/start"
      method="post"
      onSubmit={(event) => {
        if (prepareBankAuthorizationWindow(event.currentTarget)) {
          window.dispatchEvent(new Event(BANK_AUTHORIZATION_STARTED_EVENT));
        }
      }}
    >
      <input type="hidden" name="bankConnectionId" value={row.id} />
      <input type="hidden" name="aspspName" value={row.action.name} />
      <input type="hidden" name="country" value={row.action.country} />
      <Button
        type="submit"
        variant="outline"
        size="sm"
        aria-label={`Reconectar ${row.name}`}
      >
        Reconectar
      </Button>
    </form>
  );
}
