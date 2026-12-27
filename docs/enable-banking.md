# Enable Banking

This app should use Enable Banking as the primary Open Banking / PSD2 provider
for read-only bank account data.

GoCardless Bank Account Data was initially considered, but new private signups
were not available when the project reached the banking-provider step. Enable
Banking supports the project's immediate personal-use path because it allows a
restricted production application to link the owner's own accounts.

## Provider Decision And Recorded Setup

The following portal setup and ASPSP availability were recorded during earlier
integration work. Local code inspection does not revalidate live provider
availability, beta status, consent limits, or production registration. The app
reads current ASPSP settings at runtime; verify them before operational changes.

Status:

- Enable Banking application created.
- Environment: production.
- Service: Account Information.
- Application mode: restricted to own linked accounts.
- CaixaBank and ING appear as available ASPSPs and have been linked manually in
  the Enable Banking portal.
- Trade Republic appears as a Spanish and German personal AIS ASPSP. The
  integration is currently marked beta and reports a maximum consent validity
  of 90 days.
- Trade Republic AIS covers its current-account cash balance and booked cash
  movements. It does not expose brokerage positions, crypto holdings, or total
  portfolio valuation. Reviewed [PDF imports](portfolio-imports.md) supply a
  separate portfolio snapshot; hiding the dashboard Beta badge does not change
  provider status.

Registered application URLs:

```text
Application URL:
https://money-juggle.vercel.app/

Redirect URL:
https://money-juggle.vercel.app/api/bank-connections/enable-banking/callback

Privacy policy URL:
https://money-juggle.vercel.app/privacy

Terms of service URL:
https://money-juggle.vercel.app/terms
```

No `/privacy` or `/terms` page is present in the current source. These recorded
registration URLs do not establish working app routes. Confirm the provider
requirements and deployed behavior before relying on them; adding those pages
is a separate feature task.

## Read-Only Scope

Allowed:

- List supported ASPSPs for relevant countries.
- Start an account information authorization flow.
- Redirect the owner to the bank for consent.
- Read linked accounts.
- Read account details.
- Read balances.
- Read transactions.
- Refresh data for previously linked own accounts while consent remains valid.

Not allowed:

- Payment initiation.
- Transfers.
- Mandates.
- Checkout.
- Scraping.
- Storing bank credentials.
- Exposing provider credentials or signing keys to the browser.

Enable Banking also offers payment-related capabilities, but this app must only
use Account Information.

## Important Concepts

### ASPSP

An ASPSP is an Account Servicing Payment Service Provider. In practice, for this
app, it usually means the bank or financial institution that holds the account,
such as CaixaBank, ING, or Trade Republic.

The app's `institutions` table can store Enable Banking ASPSP references as
provider-specific institution identifiers.

### Application Certificate

Enable Banking uses an RSA private key and public certificate for authorizing API
requests. The private key signs JWTs from the server. Enable Banking stores the
public certificate and uses it to verify that requests come from the registered
application.

The public certificate is safe to provide to Enable Banking. The private key is
a secret and must remain server-only.

The documented local key convention is:

```text
.secrets/enable-banking/private.key
.secrets/enable-banking/public.crt
```

`.secrets/` is ignored by Git. Do not commit the private key.

### Own Linked Accounts

The current Enable Banking application is not a public multi-user integration.
It is a production application restricted to accounts that the owner explicitly
links through the Enable Banking portal or flow.

This fits the initial `money-juggle` scope:

- The app is personal.
- The owner is the only intended user.
- CaixaBank, ING, and the Trade Republic current account can be linked without
  requesting general commercial availability.
- The app should still model ownership with `user_id` so it can grow safely.

## Conceptual Integration Flow

1. The owner signs in to `money-juggle`.
2. The app offers a bank connection flow for supported ASPSPs.
3. Server-only code creates or starts an Enable Banking authorization flow.
4. The browser is redirected to the authorization URL.
5. The owner completes consent with the bank.
6. Enable Banking redirects back to the registered callback URL.
7. Server-only code validates the callback and stores consent state.
8. Server-only code lists linked accounts.
9. Server-only code fetches account details, balances, and transactions.
10. The app stores normalized data under the authenticated user.

The connection, balance, and transaction flows below are implemented. Future
changes should preserve these boundaries and remain small and reviewable.

## Implemented Connection Flow

The first connection flow now uses these Enable Banking Account Information
endpoints:

- `GET /aspsps` to list Spanish personal ASPSPs for the `AIS` service.
- `POST /auth` to start authorization for a selected ASPSP.
- `POST /sessions` from the callback handler to exchange the returned `code`
  for an authorized session and account list.

Implemented app routes:

- `GET /api/bank-connections/enable-banking/aspsps`
- `POST /api/bank-connections/enable-banking/start`
- `GET /api/bank-connections/enable-banking/callback`

The callback route is:

```text
https://money-juggle.vercel.app/api/bank-connections/enable-banking/callback
```

The start route requests only Account Information access:

- `balances: true`
- `transactions: true`
- `psu_type: personal`
- `language: es`

The app passes the Supabase user ID as `psu_id` instead of an email address.
Enable Banking stores only its derived `psu_id_hash`, which the app keeps for
operational consent tracking.

The start handler requires:

- An authenticated Supabase user.
- A server-side email allowlist match.

The callback handler requires a returned `state` matching a pending connection
that was created by the authenticated, allowlisted start handler. The callback
uses that pending connection's stored `user_id` so the bank redirect can
complete even if the browser does not present a fresh Supabase session on the
return request.

An authorization is successful only when `POST /sessions` returns at least one
account. Enable Banking can report an `AUTHORIZED` session with an empty
account list, particularly while an ASPSP integration is in beta. The callback
stores that outcome as `error` with public status `no-accounts-added`, skips PSU
header discovery and initial balance synchronization, and presents a retryable
institution card. A historical `linked` row with no accounts is interpreted the
same way by the private view and is excluded from synchronization. This avoids
presenting an impossible balance refresh as merely pending.

If an authorization redirect is abandoned and no callback arrives, the stored
connection remains `linking` for audit history. The server prepares a
15-minute stale deadline from the attempt's `linking_started_at` timestamp
(stored in provider metadata), falling back to `created_at` for older rows,
and the bank card schedules that transition in the browser. Operational updates
to the connection row do not postpone this deadline. When the deadline passes,
its spinner becomes a retry action without requiring a reload or a new sign-in.

Dashboard and balance synchronization acquire operational leases only for
connections already marked `linked` that contain at least one account. Pending,
failed, or empty authorization attempts are not sync candidates and cannot have
their stale clocks affected by sync bookkeeping.

On an installed iOS Home Screen web app, the connection form opens the provider
authorization in a named browser context created with `window.open`. This keeps
third-party authorization inside the web app when WebKit can preserve the
original context. The new context does not retain `window.opener` access to the
private dashboard.

Some bank app-to-app flows can still return the HTTPS callback to the owner's
default browser because a Home Screen web app cannot claim native Universal
Links. The callback therefore ends on the public
`/bank-connection-result` page, which reveals no account data and attempts to
close a script-opened authorization window only after success. Errors remain
visible with an explicit close action and a link back to the dashboard. If the callback lands in a regular
browser tab, it tells the owner to return through the Money Juggle Home Screen
icon. While a card is `linking`, the private web app refreshes its server view
when it becomes visible, receives focus, or is restored from page history, so a
completed connection appears without reloading or waiting for the stale timer.

The app stores account metadata returned by the authorized session, including
Enable Banking account `uid`, display name, currency, account type, and only
the last four IBAN characters when available.

Trade Republic uses this same connection flow and normalized storage. Its
dashboard card labels the synchronized total as `Efectivo` because the total is
the selected current-account cash balance, not the combined value of cash,
brokerage positions, and crypto holdings. Its cash movements use the same
`transactions` rows, deduplication rules, categorization, labels,
reconciliations, filters, and reports as CaixaBank and ING movements. The card
shows imported `Inversiones` separately from the latest confirmed PDF report
date; it never combines PDF cash with AIS cash.

Balances are synchronized automatically by server-only code after a connection
is completed and through an internal `POST /api/sync/balances` request when the
private home screen detects missing or stale balance snapshots. The same route
accepts an authenticated `force=true` request from the dashboard's manual
refresh control so every linked connection can request a fresh balance.

Routine dashboard refresh uses `POST /api/sync/dashboard` as its single
authenticated entry point. It evaluates and fetches eligible balances before
starting transaction synchronization, so the two account-data resources are
never requested concurrently by one dashboard operation. The resource-specific
routes remain available as isolated server boundaries, but the dashboard does
not launch them in parallel.

Interactive account-data requests forward the available PSU context from the
authenticated Next.js request. The app reads each ASPSP's
`required_psu_headers` setting, sends all required values or sends no PSU
headers, and never persists the owner's IP address, user agent, or other browser
headers. Existing connections resolve and retain only the provider's required
header names in `provider_metadata`; new connections retain that setting from
the ASPSP selected during authorization.

Transactions are synchronized by server-only code through
`POST /api/sync/transactions`. Incremental synchronization fetches from the
first day of the previous month through the current day for each linked Enable
Banking account. The overlap allows late or provisional transactions to be
updated without reloading the full history. The route normalizes rows into the
app's `transactions` table and keeps the private views responsive by showing
cached Supabase rows while the refresh runs.

Transaction retrieval keeps the original date range, strategy, and PSU headers
on every continuation request. Every received page is retained, including one
returning a repeated key or pages received before a later request fails. Later
request failures retain their sanitized provider code, respect rate limits, and
invalidate consent when the provider reports an invalid session. Strong transaction identifiers deduplicate repeated
movements while preserving updated provider fields; unidentified movements are
left for normal transaction normalization and persistence.

The client permits at most two retries after a repeated continuation key, with
an overall ceiling of 100 page requests per account. Exhaustion records a
partial result with its truncation reason. Incomplete syncs retain received
movements, do not advance transaction freshness, and set an owner- and
session-scoped 15-minute transaction retry deadline in provider metadata.
Both automatic and manual requests respect this deadline and report an
incomplete result while waiting. Balance requests remain independent. Successful
transaction sync clears the deadline. No recurring client retry loop is added.

Normalized transaction rows are deduplicated by their owner-scoped stable
identity and persisted in bounded batches. Each batch preserves the original
`first_seen_at`, advances `last_seen_at`, and omits user-owned fields such as
`category_id` from the provider upsert payload.

The server-side transaction sync accepts an explicit date range and mode.
Incremental syncs use Enable Banking's `default` transaction strategy for
recent updates. Historical backfills use `longest`, which asks the provider for
the longest available history at or after the requested lower boundary. Sync
runs retain their mode, requested range, account count, transaction count, and
any account-level failures after completion.

The owner-only `POST /api/sync/transactions/backfill` route requests the current
calendar year through the current day. It skips bank connections that already
have a successful transaction backfill run for the current authorization.
Reconnection records its authorization timestamp so an earlier session cannot
suppress importing accounts newly included in the renewed consent. Failed and partial connection runs
remain eligible for an idempotent retry. The route is server-only, requires an
authenticated allowlisted user, and does not expose provider responses or
credentials to the browser.

The private dashboard shows an `Importar historial` button below the bank cards
only when at least one linked connection has accounts and no successful
transaction backfill. The button reports progress and retry state through its
label, refreshes the private view from Supabase after the request, and
disappears once every eligible connection has completed its initial backfill.

The same dashboard control area exposes `Actualizar`. On initial page load it
automatically runs incremental transaction sync together with freshness-limited
balance sync. Automatic balance and incremental transaction work use a six-hour
freshness window. A manual click forces both resources while still respecting
provider cooldowns and connection leases, and runs the same overlapping
incremental transaction range. The buttons share an operation state so refresh
and historical backfill cannot be launched concurrently from the UI.

While any dashboard refresh or historical import is active, the private layout
also pulses the app logo with its brand color. This global feedback complements
the existing button spinner and stops on success, failure, cancellation, or a
provider cooldown response.

The private `Transacciones` tab presents cached rows for the month selected in
the URL as a review surface: transactions are grouped by owner-controlled reporting date, marked
with the source bank logo or fallback, and can be filtered by institution or by
income/spending direction. Its month controls query Supabase only and do not
change the provider sync boundary; Enable Banking requests still only happen in
server-side synchronization code.

## What To Store

Store enough information to understand and manage consent and synchronization:

- Provider name: `enable_banking`.
- Enable Banking ASPSP identifier.
- Internal institution row.
- External authorization or session identifier if provided by the API.
- Consent status.
- Consent expiration date if provided.
- Linked Enable Banking account identifiers.
- Last successful sync time.
- Sync failures.
- Consent lifecycle events.

For transactions, store normalized fields plus identity fields that make sync
idempotent:

- Internal account row.
- Provider name: `enable_banking`.
- Booking status: for example `booked`, `pending`, or `information`.
- Transaction amount and currency.
- Booking date and value date when available.
- Description or remittance information.
- Counterparty or merchant fields when available.
- Provider transaction ID when available.
- Provider internal transaction ID if available.
- Bank-provided references when available.
- App-computed `stable_import_key`.
- App-computed `deduplication_fingerprint`.
- `identity_source`, so it is clear which identity rule was used.
- First and last time the transaction was seen by sync.

Avoid storing:

- Enable Banking private keys in the database.
- Bank credentials.
- Unnecessary raw payloads.
- Sensitive tokens unless a clear server-side design requires them.

Raw transaction payloads should be avoided by default. If a limited
`raw_provider_data` field is useful for debugging, it should be intentionally
scoped and should not become a dumping ground for every API response.

## Transaction Identity

Transaction sync must be idempotent. If the same bank transaction is fetched
repeatedly, the app should update the existing row instead of creating a
duplicate.

There is no single external transaction ID that should be assumed to exist for
every transaction across all providers and banks. Provider IDs and bank-provided
references are useful but may be optional or bank-dependent.

Implemented identity priority (see
`lib/db/enableBankingTransactions/transactionIdentity.ts`):

```text
if provider_internal_transaction_id exists:
  provider_internal:{account_id}:{provider_internal_transaction_id}

else if provider_transaction_id exists:
  provider_transaction:{account_id}:{provider_transaction_id}

else if entry_reference exists:
  entry_reference:{account_id}:{entry_reference}

else if end_to_end_id exists and is meaningful:
  end_to_end:{account_id}:{end_to_end_id}

else:
  fingerprint:{account_id}:{deduplication_fingerprint}
```

Important rules:

- Always scope external transaction identifiers to the internal `account_id`.
- Keep the internal Supabase `transactions.id` separate from provider
  identifiers.
- Store the original identifiers even when `stable_import_key` is computed from
  another identifier.
- Store `identity_source` to make future debugging possible.
- Use a unique constraint on `user_id`, `account_id`, and `stable_import_key`.

## Transaction Fingerprints

`deduplication_fingerprint` is the fallback identity when no useful external
identifier is available.

The implemented SHA-256 input includes account ID, separate booking and value
dates, signed amount text, currency, description, counterparty and
merchant names, account suffix, bank transaction code, and merchant category
code. Whitespace and text normalization happen before hashing; amount
sign/whitespace handling happens during mapping, but equivalent decimal
representations are not canonicalized before hashing. See `transactionIdentity.ts`
and `rowIdentity.ts` under `lib/db/enableBankingTransactions/`.

Fingerprints are useful but imperfect. They can collide in rare cases, for
example two same-day card payments for the same amount and merchant. They can
also change if the bank later updates text or dates. For that reason,
fingerprints should be treated as fallback identity, not as a stronger source
than provider IDs.

## Transaction Upsert And Reconciliation

Current persistence in
`lib/db/enableBankingTransactions/persistTransactionRows.ts` deduplicates input
by owner/account/stable key, looks up matching existing keys, and upserts in
batches of 100. It preserves first-seen time, non-null reporting dates, and
category/label/reconciliation metadata omitted from the provider payload.

Matching a new stable key against older external identifiers or fallback
fingerprints is not implemented. Pending-to-booked promotion and changed
fingerprints need explicit design and tests before being described as safe
automatic merging. Unique provider-ID indexes constrain some duplicates but do
not implement promotion. This is distinct from the owner's finalized financial
reconciliation groups, which already exist for neutral cash-flow reporting.

Sync can store pending rows. Excel export uses booked rows only; current
cashflow/chart builders do not enforce the same booking-status restriction.

## Consent Expiration

Sync checks stored consent deadlines before provider requests. An expired,
closed, or revoked provider session changes the connection to `expired` or
`revoked` and records a consent event. The update is scoped to the owner and
current session ID, preserving accounts and financial history. The dashboard
shows a Spanish reconnection action and does not retry invalid sessions.

PSD2 consents expire. The app should make expiration visible in the data model
and UI.

Implemented lifecycle behavior includes:

- Marking connections as expired when consent is no longer valid.
- Showing a Spanish user-visible reconnection message.
- Starting a fresh authorization flow when reconnection is requested.
- Preserving historical account and transaction data unless the owner
  intentionally removes it.

## Reconnection

The dashboard posts the existing connection ID for reconnection. The start
handler verifies owner, provider, institution, and retry eligibility before
starting authorization, then reuses the connection with a fresh callback state
and start timestamp. The original connection creation date and consent events
remain intact.

Settings shows one row per bank with the connection status and the latest stored
balance and movement sync outcomes. It prefers a linked connection, then an
authorization in progress, and otherwise shows the most recently created
connection. This only changes what is displayed; earlier connections and their
data remain stored. An active connection can be reauthorized when
either resource reports an inaccessible or missing account
(`ASPSP_ACCOUNT_NOT_ACCESSIBLE` or `ACCOUNT_DOES_NOT_EXIST`). Those codes do not
mark the consent expired. The server independently checks the latest evidence
before accepting the request. After a successful authorization, sync runs from
before the new session do not determine its health.

Callbacks match returned accounts using the primary provider identification hash, the
server-generated IBAN fingerprint, or unchanged provider account IDs. They
validate the complete matching plan before writing accounts. Ambiguous or
unidentifiable historical accounts stop completion with `account-match-required`;
name or last-four matching is never sufficient. Internal account IDs remain
unchanged, preserving balances, transactions, categories, and labels. Accounts
omitted from the new consent become inactive and are excluded from sync and
current balance totals, while their historical transactions remain accessible.
Provider identification hashes are retained in server-only connection metadata.
Secondary hashes are not treated as unique identity evidence because the
provider documents them as suitable for fuzzy matching.

Legacy accounts may have neither a fingerprint nor a stored identification hash.
Before matching them, the server reads `GET /sessions/{previous_session_id}` and
recovers primary hashes from `accounts_data` by the exact historical provider
account UID. It accepts only the expected institution and never relies on
response order, account names, or last-four digits. A missing or inaccessible
old session falls back to owner review rather than discarding the history.

If matching still fails, connection metadata retains a sanitized pending session
and a random review ID for a 15-minute review window, capped by consent expiry.
Full IBANs, alternative account numbers, and raw detail strings are excluded;
only server-generated fingerprints and last-four digits are kept alongside the
server-only session ID and hashes. The connection remains `error` and excluded
from synchronization. Callback logs distinguish `session-authorization`,
`psu-headers`, `connection-completion`, and `account-matching`, with safe reason
codes for missing, ambiguous, duplicate, or conflicting identities.

The authenticated `/bank-connections/{id}/review` page lets the allowlisted owner
explicitly select a historical account or declare a genuinely new account for
each returned account. The callback result and dashboard both link to this page.
The form uses native required selects and a checkbox for progressive enhancement
before hydration; this is a scoped UI exception to the normal shadcn selection
components. Prepared view data exposes only display fields, internal account
IDs, and the opaque review ID, never provider session IDs, hashes, or full IBANs.
Submission acquires the connection lease, verifies ownership, provider, pending
review ID, deadline, consent validity and current provider session authorization,
then validates every selection before account writes. Foreign accounts,
duplicate selections, stale attempts, and overrides of known strong identities
are rejected. Explicit confirmation is required because omitted historical
accounts will become inactive. The completion event records whether matching
was automatic or owner-confirmed. Success or a fresh authorization clears the
pending review; expired review data cannot be used to complete a connection.

Reconnection clears transaction freshness and rate-limit cooldown, and records a
`reconnected` consent event. No schema or RLS changes are required.

Reconnection should be treated as a normal lifecycle event, not an exceptional
state.

The app should:

- Keep the old connection history.
- Start a new authorization flow or update the existing connection according to
  the chosen design.
- Record a `consent_events` row.
- Resume sync only after consent is valid again.

## Synchronization Errors

A transaction account is complete only when pagination finishes normally.
Truncated accounts count as partial, not succeeded. Accounts deferred during a
retry deadline or provider cooldown count separately as `deferredAccountCount`;
they do not count as newly attempted, failed, or partial downloads. Route
responses expose `hasErrors`, `incomplete`, `retryPending`, and prepared bank
feedback containing only the institution name, resource, issue kind, and retry
deadline. The legacy `partialFailure` field remains a compatibility aggregate;
the dashboard no longer uses it to choose an error tone.

The dashboard uses red only for actual failures, amber for incomplete received
movements, and neutral informational text for deferred downloads and concurrent
syncs. Messages identify the bank and distinguish balances, recent movements,
and historical imports. Retry deadlines are displayed in Europe/Madrid time;
they describe when a manual retry is allowed, not a scheduled automatic retry.
Structured failure feedback survives HTTP 429 and 500 responses. Fully
successful refreshes replace their earlier notices. A completed historical
import resolves earlier movement notices for that bank without clearing balance
failures or another bank's pending work; incremental success alone does not
prove a previously partial historical import complete. Actual account fetch
failures also populate the operational sync-run error code, while pagination
warnings remain in warning metadata. No schema or RLS changes are needed.

Partial pages are persisted, but transaction
freshness advances only if every account completed without failures or warnings;
a fully successful empty response still advances freshness.

Provider error codes take precedence over HTTP status. `EXPIRED_SESSION`,
`CLOSED_SESSION`, and `REVOKED_SESSION` require bank reauthorization; they are
not signing-key failures. Banking failure logs distinguish the operation or
phase and a bounded failure category. They include the HTTP status and
recognized provider code when available, never raw provider messages, response
payloads, or session credentials. Unrecognized errors still produce a
classified log entry. A generic 401 or 403 does not establish that the signing
key is incorrect.

Sync errors should be recorded in `sync_runs`.

Useful fields:

- Status.
- Error code.
- Sanitized error message.
- Start and finish times.
- Connection or account affected.
- Retry eligibility.

Do not store secrets or full sensitive API responses in error logs.

## Secret Handling

Enable Banking credentials and signing material must live only in server-side
environment variables or local ignored secret files.

Never expose:

- `ENABLE_BANKING_APPLICATION_ID` if it is not needed by client code.
- `ENABLE_BANKING_PRIVATE_KEY`.
- Provider access tokens or authorization tokens.
- Supabase service role keys.

Any variable containing secrets must not use `NEXT_PUBLIC_`.

Current implementation variables:

- `ENABLE_BANKING_APPLICATION_ID`: registered Enable Banking application key ID.
- `ENABLE_BANKING_PRIVATE_KEY`: RSA private key PEM. In hosted environments this
  can contain escaped newlines (`\n`), which the server normalizes before
  signing.
- `ENABLE_BANKING_PRIVATE_KEY_PATH`: optional local-only path to an ignored PEM
  file, such as `.secrets/enable-banking/private.key`.
- `ENABLE_BANKING_API_BASE_URL`: optional override. Defaults to
  `https://api.enablebanking.com`.

## First Signed API Call

The first implemented API call is intentionally narrow:

```text
GET https://api.enablebanking.com/application
```

The server signs a JWT with the registered application ID as the `kid` and sends
it in the `Authorization: Bearer <JWT>` header. Enable Banking responds with
metadata for the application associated with the JWT key ID.

This verifies:

- The private key can sign requests from server-only code.
- Enable Banking accepts the JWT.
- The application ID and private key match the registered application.

This verification route itself does not verify:

- CaixaBank or ING account consent.
- Linked accounts.
- Balances.
- Transactions.
- Any stored bank connection state.

Those capabilities are implemented through the dedicated bank connection,
balance sync, and transaction sync routes described above.

The internal verification route is:

```text
GET /api/integrations/enable-banking/application
```

It requires an authenticated Supabase session and an allowed email. It returns
only safe application metadata and sanitized errors. It must not return signed
JWTs, private keys, provider credentials, or raw Enable Banking error payloads.

## Client/UI Separation

The UI may:

- Show available banks.
- Start a connection flow by calling an internal server endpoint.
- Redirect the browser to the consent URL returned by the server.
- Show connection and sync status.

The UI must not:

- Call Enable Banking directly.
- Hold Enable Banking credentials or signing keys.
- Parse raw Enable Banking payloads.
- Decide whether a user can access another user's connection.

Server-side modules should own the Enable Banking client, request signing,
request handling, normalization, and persistence.

## Remaining Implementation Notes

The initial Enable Banking path has now progressed through signed requests,
ASPSP listing, account information authorization, callback handling, account
storage, balance sync, and overlapping incremental transaction sync. Future work should
still prefer small steps:

1. Add focused tests for transaction identity and sync idempotency.
2. Verify existing reconnection and owner account-review flows against real bank
   return behavior when explicitly requested; do not rebuild them as missing features.
3. Add scheduled sync only after manual and authenticated sync behavior is well
   understood.
4. Keep all provider calls server-only and Account Information only.

Each step should be verified before moving to the next one.
