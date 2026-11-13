# Architecture

The app is an implemented Next.js application with server-side integration
boundaries. It continues to grow in small slices. See
[current state](current-state.md) for capabilities and deferred work.

```text
Browser / mobile
  -> Next.js App Router on Vercel
  -> Supabase Auth
  -> Supabase Postgres with RLS
  -> Enable Banking Account Information API
```

## Frontend Responsibilities

The frontend should:

- Render user-visible screens in Spanish.
- Start authentication and bank connection flows.
- Show connection, account, balance, transaction, and report states.
- Let the owner add app-owned metadata such as categories and labels.
- Render Dashboard, Transactions, Evolution and Investments as separate active
  sections, with an owner-reviewed portfolio import flow.
- Call internal Next.js endpoints or server actions when server work is required.
- Never call Enable Banking directly.
- Never receive Enable Banking signing keys, provider tokens, service role keys, or raw sensitive integration credentials.

## UI System

The project uses shadcn/ui with the selected preset as its default UI foundation.

Default UI directive:

- Prefer shadcn/ui components from `components/ui/` before creating custom UI primitives.
- Add new shadcn/ui components through the configured preset when a feature needs them.
- Keep `app/globals.css` focused on shadcn imports, theme tokens, and base rules.
- Avoid building local one-off card, button, input, tooltip, dialog, or layout primitives when a shadcn/ui component can cover the need.
- Use Tailwind utilities for screen-specific composition and spacing instead of accumulating named global CSS classes.
- Create custom UI only when the selected preset cannot express a required product interaction, and document that exception.

## Backend Responsibilities Inside Next.js

Next.js server-side code should:

- Validate the authenticated user.
- Enforce email allowlist behavior.
- Talk to Enable Banking from server-only code.
- Store and update consent, account, balance, transaction, and sync state.
- Store and update user-owned financial annotations such as categories and
  labels without letting provider sync overwrite them.
- Use Supabase server clients appropriately.
- Keep sensitive environment variables private.
- Normalize external API responses before persistence.

Server-side code currently lives in:

```text
app/api/
lib/auth/
lib/data/
lib/domain/
lib/db/
lib/enableBanking/
lib/imports/tradeRepublic/
lib/supabase/
lib/reports/monthlyExport/
lib/views/
```

`app/api/` owns thin Route Handlers. `lib/views/` prepares route-level props.
`lib/data/` exposes the single application-facing banking data source.
`lib/db/` owns persistence helpers. `lib/enableBanking/` owns server-only
provider calls and request signing.

## Data Source Boundary

UI components should receive prepared props and should not fetch financial data
directly. Route TSX files should stay thin and delegate data preparation to
server-side view functions under `lib/views/`.

Data collection should go through the application-facing contract under
`lib/data/`. Its single server-only implementation reads Supabase Auth/Postgres
and Enable Banking. This keeps provider and persistence details out of UI code
without maintaining alternate runtime behavior.

The private home view loads only the active tab. Transactions reads its month
and review catalogs; Dashboard reads bank state and monthly cashflow; Evolution
alone reads annual movements and adjustments. Investments reads only portfolio
snapshots and their history; Dashboard additionally reads the latest portfolio.
Inactive panels are not mounted,
so a hidden Dashboard cannot start its automatic synchronization. Tab changes
update the URL while retaining the selected month.

`HomeTabs` selects the requested tab immediately, before server navigation
finishes. A client navigation store blocks competing tab selections while the
React transition is pending. Other tab buttons are disabled for both pointer
and keyboard input; the selected tab remains visually active. Completed
navigation reconciles the selection with the server, including browser history
changes and interrupted transitions.

The tab panel and its shared `LoadingOverlay` remain mounted across section
changes. Outgoing content unmounts as soon as a tab is selected, and only the
completed section's content mounts when its response is ready. The overlay
retains the previous content height with a 320 px minimum and reuses the
transaction list's Liquid Orb, 500 ms fades, and reduced-motion/GPU fallbacks.
Cached responses do not incur an artificial loading delay. Monthly transaction
loading continues to use the same overlay through `TransactionListLoading`.

On desktop, the Base UI tab list owns one persistent underline indicator.
The list sits beside the provider status icon at the left of the page, replacing
the former account heading. Transactions and Investments omit redundant section
headings while retaining accessible section labels and their actions.
Below 768 px it uses 28 px icons with transparent 44 px hit areas and hides the
underline. A scoped proximity controller scales only the content, from 1 to
1.35, starting 16 px outside the fixed tab area. Touch and reduced-motion
preferences disable the effect. The desktop underline position uses
`transform: translateX(...)`, and its transform and width animate for 200 ms.
Reduced motion disables the transition. This explicit transform is required
because Tailwind 4 translation utilities set the separate CSS `translate`
property, which a `transform`-only transition does not animate.

Navigation state and overlay timing are verified with unit tests. Local app
startup was not requested, so section transitions and shader appearance still
need visual verification when browser-based testing is authorized.

The current private home view is prepared under `lib/views/privateHomeView/`.
It loads provider status, bank card state, selected-month transactions,
transaction category groups, and active transaction labels before the route
renders UI components. The
validated `month=YYYY-MM` URL value is resolved into a range in
`lib/domain/transactionRanges.ts`, so the tabs receive prepared reporting data
instead of querying persistence directly. Malformed and future periods fall
back to the current month.

The private UI is split into five tabs:

- `Dashboard`: bank institution cards, aggregate cash balances, latest imported
  Trade Republic investments, and selected-month income and expense cards.
- `Transacciones`: selected-month transaction review with date grouping,
  institution cues, signed amounts, reporting-date edits, finalized
  reconciliation dialogs, client-side filters over already-loaded
  owner data, category filtering, inline manual category assignment, label
  chips, detail-dialog label assignment, and month navigation.
- `Evolución`: current-year income and expense trend chart with 12 monthly
  points, annual income and spending totals, a selected-month category expense
  radar, and a same-sized radial current-year expense breakdown by label.
  Annual income and expense reporting and the label breakdown exclude
  `savings_transfer` movements in both directions (ADR-054).
  A full-width annual savings line chart appears last and totals signed
  original `savings_transfer` transactions by month, including financially
  neutral movements.
  Negative amounts reduce savings and can produce a negative month (ADR-046).
  The visualizations are calculated from cached transaction rows with
  shadcn/Recharts.
- `Inversiones`: latest reviewed PDF positions and observed cash/investment history.
- `Configuración`: owned category rules and proposals in one half-width card,
  a fixed-height scrolling table and review/edit dialogs.

The selected month is shared by transaction rows, cashflow cards, and the
category expense radar. Transactions updates the month through the native History API and reads only
`GET /api/transactions/month`. The initial page and endpoint share the same
server-side monthly view. The endpoint validates session and allowlist, derives
ownership from the session, and reads Supabase through RLS. Its responses are
private and not HTTP-cached. It never calls Enable Banking. Evolution continues
to use server navigation. Moving between periods does not trigger historical
Enable Banking requests.
The category expense radar owns its month navigation transition. Clicking a
month arrow immediately displays the requested month, disables both arrows,
and covers the old chart with the shared Liquid Orb overlay, centered in the
chart area. The previous amount is hidden while loading. The chart keeps its
height and uses the same 500 ms fades and reduced-motion/GPU fallbacks as
transactions. When the transition settles, the server's month, amount, and
chart are displayed, including empty or error results; interrupted navigation
returns to the committed month. Its subtitle contains only the formatted
expense amount, with no repeated month, category list, or uncategorized count.
The annual evolution line, labeled-expense radial, and annual savings line do
not change with the selected month.

## Supabase Responsibilities

Supabase should provide:

- Email and password authentication.
- Session management for the app.
- Postgres persistence.
- Row Level Security for financial data.
- Ownership boundaries through `user_id`.
- Production database backups and operational visibility.

Supabase should not be treated as a place to bypass security. RLS must be part of the design from the first schema migration.

## Enable Banking Responsibilities

Enable Banking Account Information should provide PSD2 access for supported banks:

- ASPSP discovery.
- Account information authorization flows.
- Bank consent redirects.
- Linked accounts.
- Account details.
- Balances.
- Transactions.

Enable Banking should not be used for payment initiation, transfers, mandates, checkout, billing requests, or scraping.

## Future Cobee By Pluxee Responsibilities

Cobee by Pluxee is a candidate external data source for flexible compensation
consumption data, especially restaurant expenses paid through Cobee.

This integration should stay separate from PSD2 banking:

- Cobee API calls should happen only in server-side code.
- Cobee `clientId`, `clientSecret`, and JWT access tokens must remain
  server-only.
- Cobee data should be normalized into app-owned rows before being used by
  reports.
- The first useful scope should be read-only consumption reporting, not employee
  administration, payroll mutation, or benefit management.
- Any overlap with bank transactions should be treated as reconciliation or
  comparison data, not as a replacement for synced bank movements.

See `docs/cobee.md` for the initial research notes.

## Authentication Flow

Conceptual flow:

1. User enters the owner email and password.
2. The server checks whether the submitted email is allowed.
3. Supabase verifies the credentials and creates a cookie-backed session.
4. The app checks the authenticated Supabase email against the allowlist again.
5. A Next.js Proxy refreshes expiring auth tokens and returns updated cookies.
6. Private routes become available only to allowed authenticated users.

The allowlist check is important even for a personal app because the login page
is still publicly reachable. The app does not expose sign-up, password recovery,
or password-change routes.

## Bank Connection Flow

Conceptual flow:

1. Authenticated user selects a bank.
2. Server code requests or confirms the Enable Banking ASPSP.
3. Server code creates or starts an account information authorization flow.
4. The app redirects the user to the bank consent page.
5. User completes consent at the bank.
6. Enable Banking redirects back to the app.
7. Server code verifies the returned authorization state.
8. Server code lists linked accounts.
9. The app stores bank connection and account metadata.

The database should preserve the consent state clearly enough to answer: which institution or ASPSP was connected, which provider authorization flow was used, which accounts were linked, when consent expires, and what the current status is.

## Synchronization Flow

Conceptual flow:

1. Dashboard mount triggers freshness-limited sync, a manual update forces recent
   refresh, or the owner requests a current-year historical backfill.
2. Server code loads active bank connections for the user.
3. Server code fetches account details, balances, and transactions from Enable Banking.
4. Data is normalized and stored.
5. A `sync_runs` record captures success, failure, timing, and error details.
6. Expired or failed consents are marked for reconnection.

Scheduled sync may later use Vercel Cron, but it should not be introduced before the manual sync path is understood.

## Current Folder Separation

The implemented project follows this separation. Exact files and contracts are
listed in [current state](current-state.md):

```text
app/
  (private)/
  api/
  login/
  auth/sign-out/
  bank-connection-result/
components/
  ui/
definitions/
lib/
  auth/
  data/
  db/
  domain/
  enableBanking/
  reports/monthlyExport/
  supabase/
  views/
supabase/
  migrations/
  tests/
scripts/
```

Responsibilities:

- UI routes and layouts belong in `app/`.
- Shared UI belongs in `components/`.
- Business rules belong in `lib/domain/`.
- Database access belongs in `lib/db/` or integration-specific modules.
- Enable Banking calls belong in `lib/enableBanking/` and must be server-only.
- Supabase client setup belongs in `lib/supabase/`.

## Server-Only Isolation

Enable Banking credentials, signing keys, provider tokens, and service role operations must only appear in server-side modules. The implementation uses boundaries such as:

- Server-only modules for Enable Banking clients.
- Route Handlers for bank connection callbacks and sync triggers.
- Environment variables without `NEXT_PUBLIC_` for secrets.
- Small domain functions that can be tested without external calls.

## Implemented Route Handler Locations

The current banking and sync Route Handlers are:

```text
app/api/bank-connections/enable-banking/start/route.ts
app/api/bank-connections/enable-banking/callback/route.ts
app/api/bank-connections/enable-banking/aspsps/route.ts
app/api/integrations/enable-banking/application/route.ts
app/api/sync/balances/route.ts
app/api/sync/transactions/route.ts
app/api/sync/transactions/backfill/route.ts
app/api/sync/dashboard/route.ts
app/api/transactions/month/route.ts
app/api/reports/monthly/route.ts
```

Private routes must remain thin authenticated boundaries. The bank callback
instead validates pending authorization state and stored ownership, as described
in [Enable Banking](enable-banking.md#implemented-connection-flow). Provider calls,
normalization, and database writes should stay in server-only helper modules.

## Domain And Report Logic

Implemented pure rules live in `lib/domain/`, including decimal arithmetic,
transaction dates/ranges, internal transfers, reporting movements, savings,
labels, and reconciliations. They remain independent of React and raw provider
responses. Presentation aggregations live in `lib/views/privateHomeView/`.

Monthly Excel calculation and serialization live in `lib/reports/monthlyExport/`.
The export route obtains owner-scoped data through `lib/data/`;
`scripts/monthlyReport.ts` supplies its own in-memory authenticated Supabase
session to the same database reader and report logic. Export reads saved data,
never refreshes banks, and has no server-side report persistence. Its financial
contract deliberately differs from dashboard totals. See
[Monthly Excel export](monthly-excel-export.md). The shared report reader also
loads the latest confirmed portfolio before the next month's first day through
owner-filtered exact-decimal views and checks its revision after paginated
position reads. The fourth worksheet preserves declared valuations and real
report/quote dates independently of economic totals and bank balances. It does
not export PDF cash or reconstruct investment performance.

## Transaction Month Loading

The transaction list has a persistent, data-driven loading overlay. Only a
request for the selected month may reveal its rows; old-month rows remain
hidden. The supplied Liquid Orb style 9 is rendered at 160 CSS pixels with
500 ms opacity transitions, no visible text, and a 320 px minimum list height.
The overlay reverses an interrupted fade and exits on failure as well as success.

This canvas is a deliberate custom UI exception because the existing spinner
cannot render the requested shader. The renderer keeps the source's emissive
Siri band, idle/thinking colors and timing; unrelated presets, glass, audio and
particle pipelines are omitted. It renders at 30 fps with DPR capped at 2 and
uses a CSS fallback during initialization or GPU failure. Reduced motion uses
that static fallback without fades. GPU work stops when the overlay disappears
or the document is hidden, and all resources are released on unmount.

Local browser startup was not requested. Shader fidelity and fade appearance
must be verified visually when browser-based testing is authorized.

## Browser Month Cache

Transactions uses TanStack Query v5 in the authenticated layout. Keys contain
both the authenticated user ID and resolved month. Successful initial data is
seeded with its server read time, so hydration does not issue a duplicate read.
Entries remain fresh for five minutes and inactive entries are collected after
thirty minutes. There is no prefetch, polling, automatic retry or persistent
browser storage. Stale entries revalidate on selection, focus or reconnect.

A new uncached or stale selected month covers the list with the orb until its
request completes. Focus and mutation revalidation within the same month retain
its current rows. The query cache is the source of movement and label data;
filters and dialog state reset only when the selected month changes.

Category and label writes invalidate the affected month. Label creation,
reconciliation changes and any completed or uncertain sync invalidate all months
of that user. Date edits remove out-of-period rows and invalidate both original
and destination months, including across years. In-flight reads are cancelled
before optimistic updates or invalidation. Successful writes no longer re-render
the entire home page. Dashboard and Evolution read current data on entry.

Each private layout owns its query client. Sign-out clears it before form
submission; auth changes and 401/403 responses clear it and leave the private
area. A browser back-forward cache restore reloads the server session check.
Financial reads remain authenticated and RLS-protected; caching never grants
server access. Other devices may remain out of date until the next revalidation
of a stale entry. Action failures may include an optional 401/403 status so the
client can distinguish rejected access from a recoverable save error.

## Provider Display Metadata Cache

The data-source boundary caches only normalized application display metadata and
supported-bank catalogs for five minutes through Next.js `unstable_cache`.
Keys include deployment environment, API base URL, application ID and catalog
filters. Keys and values exclude signing keys, JWTs and other credentials.
Failed reads throw before any successful value can be stored. Next.js may serve
a previous successful value while revalidating it; the displayed check time
therefore describes the last successful check, not current provider availability.

The status tooltip shows its check time and explicitly describes the result as
informational. This cache does not wrap session authorization, account reads,
balance/transaction synchronization or financial Supabase reads. Those calls
continue through their authenticated, uncached integration paths.

## Initial Load And Dashboard Progress

The private home uses a centered Steps trace on a document load for Dashboard,
Transactions, and Evolution. Its four steps validate access, read the selected
panel's data, prepare the panel, and mount the content. The authenticated layout
and prepared page must both mount before the panel is revealed. The shell only
contains branding and generic Spanish status text. Account review routes do not
use this home bootstrap gate.

Initial progress uses request-local promises and small React Server Component
Suspense checkpoints. It does not issue duplicate financial reads or serialize
the existing parallel loaders. Session, data and preparation checkpoints come
from the existing view preparation; the final checkpoint comes from a mounted
client component. Recoverable read errors are warnings and preserve the existing
panel error feedback. A private page error boundary provides a full reload retry
for unrecoverable failures. Tab navigation and subsequent server refreshes do not
restart the centered document-load trace.

Dashboard's update control sits beside the header logo and uses the same Steps
presentation inside the existing non-modal Popover primitive. Its portalled
content floats above the page without changing the layout, respects viewport
boundaries, and can close with Escape or an outside click without stopping sync.
The control is portalled from Dashboard into a header slot, preserving its
existing mount lifecycle and automatic refresh behavior. Synchronization starts
with details collapsed; only an explicit trigger click opens the popover. It
shows separate bank rows under balances and
transactions, and collapses into an Update button after the refreshed view
commits. Each bank remains running through persistence. Rows distinguish fresh
data, partial results, provider retry deadlines, expired consent and busy
connections. No account numbers or provider session data appear in the trace.

`POST /api/sync/dashboard` negotiates a private, uncached SSE response when the
caller sends `Accept: text/event-stream`; other callers retain the JSON response.
Authentication and the email allowlist run before the stream opens. Progress
events contain phase states and connection IDs with bank display names, never
raw provider responses, amounts or credentials. The terminal event retains the
existing result and its logical HTTP status because streaming headers have
already been sent. Unexpected failures produce a sanitized error event, and a
truncated stream is never treated as success.

Optional callbacks expose real resource progress without changing financial
rules. Balances still finish before transactions begin, automatic freshness is
six hours, and manual updates still use `force=true` while respecting leases,
consent and provider deadlines. Stream cancellation stops event delivery rather
than restarting or cancelling bank work. Next.js `after` retains the operation
promise so its cleanup can release leases after a browser disconnect, subject to
the deployment's normal execution duration limit. The UI invalidates monthly
queries and keeps its sync indicator active through the server refresh transition.

The custom Steps composition is a narrow exception to the default UI primitives:
it combines the existing Button, Spinner, Lucide icons and theme tokens for a
status trace that those primitives do not provide. It keeps square controls,
supports reduced motion, and announces the active step and bank to assistive
technology. Historical import and export retain their existing controls. Sign-out
sits beside monthly export as a matching square icon button with a Spanish
tooltip and accessible name; it retains the POST sign-out flow and query cleanup.

Verification uses mocked provider/database route tests, fragmented stream tests,
progress state tests and static accessible-markup checks. No local application
was started, as browser-based local testing was not requested. Visual appearance
and progressive delivery on the deployed application still require browser
verification.

## Portfolio Document Boundary

[Portfolio imports](portfolio-imports.md) use server-only PDF.js under
`lib/imports/tradeRepublic/`, exact financial validation under `lib/domain/portfolio/`,
owner-scoped persistence under `lib/db/portfolio/`, and the existing application
source for reads. The preview endpoint discards bytes after extraction; its
private review page loads a temporary draft and confirms through an atomic
`SECURITY INVOKER` RPC. No bank balance or transaction is changed.

Report dates govern history and latest-photo selection, while position quote
dates remain separate. Authenticated read views serialize decimals as strings;
chart preparation alone uses display numbers. Next.js traces the external
PDF.js worker and native dependencies explicitly for Vercel.

## Category Rule Discovery And Application

Rule management extends the single banking data source and lazy private tab
view. A dedicated Node discovery route runs pinned MiniLM q8 CPU inference
against bounded RLS-aware saved history. Build-time artifacts are verified and
traced exclusively into discovery, with runtime downloads disabled.

Confirmed rules use pure deterministic matching after provider persistence. A
narrow service-only RPC repeats current ownership, category, eligibility and
manual-origin checks under row locks. Assignment failures are deferred without
turning persisted bank sync into a failure. Discovery, manual CRUD and automatic
assignment are separate boundaries; see [Category rules](category-rules.md).
