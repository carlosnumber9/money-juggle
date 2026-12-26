# Dependency And Verification Audit

Snapshot: 2026-12-25, source commit `f02bb15`, before dependency updates.
Versions below were queried from the public npm registry, not inferred from
version ranges. This is an upgrade plan, not a claim that the target versions
have been installed or validated together.

The inventory, findings, and verification results below are the preserved
2026-12-25 baseline, not the current dependency state. See the dated completion
update at the end for the 2026-12-26 results.

## Executive Summary

- There are 37 direct packages: 24 dependencies and 13 dev dependencies.
  31 have a newer npm `latest`; six are already current.
- `npm audit` reports 40 affected package names: four critical, 18 high,
  and 18 moderate. Counts include propagated dependency findings, not 40
  independent exploitable application defects.
- `npm audit --omit=dev` still reports 31 affected names: three critical,
  18 high, and ten moderate. A production dependency classification does not
  establish that its vulnerable code is reachable in a deployed route.
- `npm outdated --all --json` reports 505 names across 761 dependency
  relationships, including 127 relationships without a locally installed
  version, such as other-platform optional binaries. Among installed entries,
  376 names have a newer `latest`, and 173 have a newer version within their
  parent's current range. These sets include direct packages and overlap.
  They are not 761 separate installed packages or mandatory direct upgrades.
- The full dependency tree is already invalid: `npm ls --all --json` reports
  `typescript@6.0.3` outside the pinned typescript-eslint peer range.
- Static checks pass. The initial coverage run failed one date-dependent test.
  After fixing its clock, all 600 tests in 127 files pass.
- Do not force TypeScript 7 or ESLint 10 into the current toolchain. Both have
  verified peer compatibility blockers described below.

## Complete Direct Dependency Inventory

Installed versions match the direct lockfile inventory. An upgrade target is a
candidate pending installation, changelog review and regression checks.
Do not use `--force` or `--legacy-peer-deps` to hide incompatibilities.

### Application And Styling Dependencies

| Package                     | Installed | Latest / candidate | Scope and required review                                                                                                          |
| --------------------------- | --------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `@base-ui/react`            | 1.6.0     | 1.10.0             | Dialogs, drawer, select, checkbox and button primitives; check focus, portals, keyboard use and controlled state.                  |
| `@huggingface/transformers` | 3.8.1     | **4.3.2**          | Major and security priority; validate offline MiniLM inference, tokenizer output, native ONNX dependencies and deployment tracing. |
| `@next/env`                 | 16.2.10   | 16.5.3             | Keep aligned with Next; used by the authenticated monthly report CLI.                                                              |
| `@number-flow/react`        | 0.6.2     | 0.6.2              | Current; keep. Used for animated balances.                                                                                         |
| `@supabase/ssr`             | 0.12.0    | 0.12.7             | Upgrade with supabase-js; new peer requires supabase-js `^2.114.0`. Review cookie refresh and authenticated server clients.        |
| `@supabase/supabase-js`     | 2.109.0   | 2.121.0            | Auth, PostgREST and server writes; preserve allowlist, ownership and narrow elevated access. Node requirement `>=22` is met.       |
| `@tailwindcss/postcss`      | 4.3.2     | 4.3.5              | Upgrade with Tailwind and corrected PostCSS resolution.                                                                            |
| `@tanstack/react-query`     | 5.104.1   | 5.108.9            | Per-user/month cache, invalidation, auth-loss cleanup and request cancellation.                                                    |
| `class-variance-authority`  | 0.7.1     | 0.7.1              | Current; keep.                                                                                                                     |
| `clsx`                      | 2.1.1     | 2.1.1              | Current; keep.                                                                                                                     |
| `date-fns`                  | 4.4.0     | 4.4.0              | Current; keep. Used in reporting-date selection.                                                                                   |
| `lucide-react`              | 1.23.0    | 1.96.0             | Check imported icon exports and visual regressions; no major bump.                                                                 |
| `next`                      | 16.2.10   | 16.5.3             | Critical security priority; align env and ESLint config, review Proxy, Server Actions, route responses and native tracing.         |
| `pdfjs-dist`                | 6.4.299   | 6.5.438            | Keep legacy Node import and worker paths working; verify PDF limits, errors, cleanup and native canvas packaging.                  |
| `react`                     | 19.2.7    | 19.3.1             | Upgrade together with react-dom and React types. Review hydration, forms and client interactions.                                  |
| `react-day-picker`          | 10.0.1    | 10.0.3             | Check calendar wrapper, Spanish dates and reporting-date selection.                                                                |
| `react-dom`                 | 19.2.7    | 19.3.1             | Requires React `^19.3.1`; do not update separately.                                                                                |
| `recharts`                  | 3.8.0     | 3.11.3             | Chart preparation, tooltips, responsive sizing and transitive es-toolkit remediation.                                              |
| `server-only`               | 0.0.1     | 0.0.1              | Current; retain server/client boundary marker.                                                                                     |
| `shadcn`                    | 4.13.0    | 4.24.1             | Refresh CLI dependency tree and CSS integration; see classification caveat below.                                                  |
| `tailwind-merge`            | 3.6.0     | 3.7.3              | Check conflict resolution through `lib/utils.ts`, especially state/variant classes.                                                |
| `tailwindcss`               | 4.3.2     | 4.3.5              | Keep aligned with PostCSS plugin; verify existing theme and generated styles.                                                      |
| `tw-animate-css`            | 1.4.0     | 1.5.0              | Check dialog, drawer and loading animations.                                                                                       |
| `write-excel-file`          | 4.1.1     | 4.1.23             | Real XLSX serialization tests exist; preserve exact financial values, sheet layout and authenticated export.                       |

### Development Dependencies

| Package               | Installed | Latest      | Recommended action                                                                                                                               |
| --------------------- | --------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@types/node`         | 26.1.0    | 26.6.12     | Align to **24.19.5**, matching the declared Node 24 runtime, instead of exposing Node 26-only APIs.                                              |
| `@types/react`        | 19.2.17   | 19.3.4      | Upgrade with React and react-dom types.                                                                                                          |
| `@types/react-dom`    | 19.2.3    | 19.3.0      | New peer requires `@types/react ^19.3.0`.                                                                                                        |
| `@vitest/coverage-v8` | 4.1.10    | **5.1.2**   | Upgrade in exact lockstep with Vitest; compare coverage scope after migration.                                                                   |
| `@webgpu/types`       | 0.1.74    | 0.1.74      | Current and used explicitly by LiquidOrb; not an unused model-only package.                                                                      |
| `eslint`              | 9.39.4    | **10.17.0** | Use **9.39.5** for the compatible batch; defer 10 until plugins support it or a separately approved lint migration replaces them.                |
| `eslint-config-next`  | 16.2.10   | 16.5.3      | Align with Next; remove the obsolete typescript-eslint override.                                                                                 |
| `fflate`              | 0.8.3     | 0.8.4       | Update; used to inspect generated XLSX files in tests.                                                                                           |
| `prettier`            | 3.9.4     | 3.10.3      | Update; inspect formatter differences without formatting unrelated files.                                                                        |
| `supabase`            | 2.109.0   | **3.8.0**   | Major with operational breaking changes; migrate scripts/docs in a dedicated slice. 2.122.1 is the latest within the current range if deferring. |
| `tsx`                 | 4.23.15   | 4.23.16     | Update; verify CLI test behavior without authenticating against a real account.                                                                  |
| `typescript`          | 6.0.3     | **7.1.2**   | Keep **6.0.3**, the latest stable 6.x, until Next lint tooling supports 7. First repair the existing invalid parser peer relationship.           |
| `vitest`              | 4.1.10    | **5.1.2**   | Major; migrate with coverage package and patched Vite. 4.1.12 is the compatible security patch fallback.                                         |

## Overrides, Runtime And CI

### Existing Overrides Block Security And Compatibility Fixes

- `postcss: 8.5.16` globally forces an affected version into Next, Vite,
  Tailwind and shadcn. The audit identifies affected ranges through 8.5.22.
  Candidate: update the override to **8.5.35**, or remove it only after confirming
  every resolved copy is patched. Next 16.5.3 declares PostCSS 8.5.23; merely
  updating Next while retaining the current override is insufficient.
- `typescript-eslint: 8.50.0` forces the old parser/plugin family, which admits
  TypeScript `>=4.8.4 <6.0.0`, while the app uses 6.0.3. It also retains vulnerable
  minimatch-related dependencies. Remove the pin and verify resolution to a
  compatible patched release; **8.77.0** supports TypeScript `<6.1.0` and ESLint 9.
  Check all nested parser/plugin copies, not just the umbrella package.

### Tool Versions

| Tool                      | Repository / local state       | Candidate                                                                                                                                                                                                       |
| ------------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js                   | Declared 24.x; local 24.22.3   | **24.24.0**, latest Node 24 LTS at audit time, marked as a security release. Keep the 24.x line.                                                                                                                |
| npm                       | Declared 10.8.2; local 11.19.1 | Align the declared and actually used version in local/CI workflows. Node 24.24.0 ships npm 11.21.3; registry latest is **12.2.3**. Treat npm 12 as a separate migration, not an incidental global installation. |
| `actions/checkout`        | v4                             | **v7.0.1**                                                                                                                                                                                                      |
| `actions/setup-node`      | v4                             | **v7.2.0**                                                                                                                                                                                                      |
| `actions/upload-artifact` | v4                             | **v7.0.2**                                                                                                                                                                                                      |

The three latest Actions use the Node 24 action runtime. The workflow currently
uses GitHub-hosted `ubuntu-latest`; confirm runner compatibility when applying
the update. An action runtime is separate from the application's `node-version`.
Consider immutable action SHA pins as an explicit supply-chain hardening choice.

`.npmrc` contains `onnxruntime-node-install-cuda=skip`, which npm 11 warns is an
unknown project option and says will stop working in its next major. The
installed ONNX installer documents `ONNXRUNTIME_NODE_INSTALL_CUDA` as an
alternative. Recheck the new ONNX installer before replacing this configuration,
and keep CPU-only installation explicit across local, CI and Vercel environments.
The `email` warning originates in user npm configuration, not this repository;
do not silently modify the user's global configuration.

## Security Findings And Transitive Upgrade Owners

All 40 affected package names from the full audit are included below. A package
may belong to more than one chain; rows are not additive vulnerability counts.
Prefer updating the owning direct package and refreshing compatible resolutions.
Do not override every transitive package to its latest major.

| Affected package(s)                                                                                                                                                                       | Audit severity | Owning chain / remediation                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next`                                                                                                                                                                                    | Critical       | Upgrade Next to 16.5.3. Findings include Proxy bypass, Server Action DoS, image/OG execution and cache disclosure issues with different preconditions.                                                                |
| `vite`                                                                                                                                                                                    | Critical       | Via Vitest; 8.1.5 is affected. Resolve a patched compatible Vite, candidate 8.4.6. Network-exposed development-server findings do not prove exposure in `vitest run`.                                                 |
| `cross-spawn`                                                                                                                                                                             | Critical       | Via ESLint and shadcn/MCP/execa; refresh affected copies. Critical findings concern Windows command spawning; macOS checks do not validate Windows behavior.                                                          |
| `proxy-addr`                                                                                                                                                                              | Critical       | Via shadcn → MCP → Express; 2.0.7 is affected, candidate 2.0.8. Not evidence of an Express server in application routes.                                                                                              |
| `@huggingface/transformers`, `sharp`                                                                                                                                                      | High           | Update Transformers to 4.3.2 and resolve patched sharp, candidate 0.35.6. New Transformers permits `^0.35.4`, but the audit also flags sharp `<0.35.5`: inspect the actual lock resolution. Next also consumes sharp. |
| `@modelcontextprotocol/sdk`                                                                                                                                                               | High           | shadcn tooling; 1.29.0 → candidate 1.32.3. Includes session authorization, request limits and credential-forwarding findings.                                                                                         |
| `body-parser`                                                                                                                                                                             | High           | MCP/Express chain; refresh to patched compatible resolution.                                                                                                                                                          |
| `brace-expansion`                                                                                                                                                                         | High           | Multiple major lines through shadcn and ESLint. Patch each supported line; do not globally force a different major.                                                                                                   |
| `browserslist`                                                                                                                                                                            | High           | shadcn/Babel chain; refresh compatible resolution and browser data.                                                                                                                                                   |
| `es-toolkit`                                                                                                                                                                              | High           | Recharts; refresh through the chart upgrade. Vulnerable template compilation is not automatically used by the app.                                                                                                    |
| `fast-uri`                                                                                                                                                                                | High           | AJV under MCP and shadcn/conf; refresh affected copies.                                                                                                                                                               |
| `ip-address`                                                                                                                                                                              | High           | Express rate-limit under MCP; refresh through shadcn dependency chain.                                                                                                                                                |
| `js-yaml`                                                                                                                                                                                 | High           | ESLint and shadcn/cosmiconfig; candidate compatible 4.3.3, not an unconditional forced 5.x.                                                                                                                           |
| `nanoid`                                                                                                                                                                                  | High           | PostCSS; patched PostCSS brings a newer compatible nanoid.                                                                                                                                                            |
| `postcss`                                                                                                                                                                                 | High           | Remove/update global vulnerable override as described above.                                                                                                                                                          |
| `shadcn`                                                                                                                                                                                  | High           | Propagates PostCSS, ts-morph and Zod findings; upgrade and re-audit the resolved tree.                                                                                                                                |
| `source-map-js`                                                                                                                                                                           | High           | PostCSS, Tailwind and coverage/magicast; refresh to compatible 1.3.0.                                                                                                                                                 |
| `systeminformation`                                                                                                                                                                       | High           | shadcn/dotenvx; refresh parent-compatible fixes before considering major overrides.                                                                                                                                   |
| `tar`                                                                                                                                                                                     | High           | ONNX Runtime 1.21.0 installer; numerous extraction findings. Transformers 4.3.2 uses ONNX 1.30.0, whose published dependencies no longer include tar. Verify removal from the resulting tree.                         |
| `undici`                                                                                                                                                                                  | High           | shadcn/dotenvx; refresh compatible 7.x fixes, candidate 7.30.5, unless updated parents deliberately adopt another major.                                                                                              |
| `zod`                                                                                                                                                                                     | High           | shadcn, MCP and React Hooks lint plugin; check both the 3.x and 4.x copies. 4.6.7 is latest, but forcing it into a 3.x consumer is not a verified fix.                                                                |
| `@hono/node-server`, `hono`                                                                                                                                                               | Moderate       | MCP/shadcn server tooling; parent updates and patched compatible resolutions.                                                                                                                                         |
| `@tailwindcss/postcss`                                                                                                                                                                    | Moderate       | Propagated PostCSS finding; plugin update alone does not defeat the existing override.                                                                                                                                |
| `@ts-morph/common`, `ts-morph`                                                                                                                                                            | Moderate       | shadcn code-generation chain; update parent, then verify minimatch resolution.                                                                                                                                        |
| `@typescript-eslint/eslint-plugin`, `@typescript-eslint/parser`, `@typescript-eslint/type-utils`, `@typescript-eslint/typescript-estree`, `@typescript-eslint/utils`, `typescript-eslint` | Moderate       | Remove 8.50.0 override and resolve a coherent patched parser/plugin family.                                                                                                                                           |
| `@vitest/mocker`, `vitest`                                                                                                                                                                | Moderate       | Patch to at least 4.1.12 as a fallback, or migrate both Vitest and coverage to 5.1.2.                                                                                                                                 |
| `baseline-browser-mapping`                                                                                                                                                                | Moderate       | Next/Browserslist; refresh patched compatible resolution.                                                                                                                                                             |
| `minimatch`                                                                                                                                                                               | Moderate       | ESLint, TypeScript parser and shadcn; check every affected major line.                                                                                                                                                |
| `postcss-selector-parser`                                                                                                                                                                 | Moderate       | shadcn; refresh compatible resolution, candidate 7.2.1.                                                                                                                                                               |
| `qs`                                                                                                                                                                                      | Moderate       | MCP/Express/body-parser; refresh compatible resolution, candidate 6.17.2.                                                                                                                                             |
| `semver`                                                                                                                                                                                  | Moderate       | Babel, lint tooling, shadcn and sharp; refresh both 6.x and 7.x copies, candidates 6.3.2 and 7.8.6.                                                                                                                   |

The lockfile also contains deprecated `boolean@3.2.0` through the old
global-agent/roarr chain. Re-evaluate after the Transformers/ONNX update.
Absence of an npm advisory is not a security certification.

### shadcn Is Not Simply An Unused CLI

`app/globals.css` imports `shadcn/tailwind.css`. The generated UI components
are local code, while the package also brings substantial CLI/MCP dependencies.
Upgrading the CLI does not regenerate or fix those copied components.

Do not remove shadcn or move it to dev dependencies based only on TS import
searches. A separate cleanup may classify it as build-time tooling, but must
preserve the CSS import and confirm deployment dependency installation behavior.
The same build-time classification review applies to Tailwind/PostCSS.

## Major Migration Details And Code Touchpoints

### Transformers.js 4

Likely files: `package.json`, `package-lock.json`, `lib/models/minilm.ts`,
`next.config.ts`, `.npmrc`, CI/install configuration and `docs/category-rules.md`.

The candidate changes ONNX Node 1.21.0 to 1.30.0, sharp 0.34.x to 0.35.x, and
introduces the standalone Hugging Face tokenizer dependency. Preserve CPU/q8,
mean pooling, normalization, batching, retry after initialization failure and
the local-only model path. Do not silently change the pinned model revision,
hashes, financial text handling or matching thresholds.

Add focused mocked adapter tests, then use synthetic local-only inputs to verify
384-dimensional finite normalized embeddings and reasonable similarity stability.
Check the native Linux x64 package layout and route tracing rules: a macOS
typecheck cannot establish that the Vercel artifact contains usable binaries.
Model smoke checks and artifact preparation were not run during this audit.

### Vitest 5

Likely files: package files, `vitest.config.ts`, affected tests and optionally
`.gitignore` if new default `.vitest/` artifacts are enabled.

Node 24 is supported. Vite becomes a required peer; npm installs it automatically,
but the resulting version must be inspected for security fixes. Coverage package
must match Vitest 5.1.2 exactly. Existing `clearMocks: true` already matches the
new default. Review hoisted mocks, awaited asynchronous assertions, fake timers
and coverage file selection. The migration guide documents stricter behavior;
no claim is made that every test already satisfies the new runner.

### Supabase CLI 3

Likely files: package files and operational instructions in `docs/supabase.md`,
`docs/category-rules.md`, `docs/transaction-labels.md` and the roadmap.

This is not a version-only update:

- `db push` and `migration list` now target the local stack by default. Existing
  `db:push` and `db:migrations` scripts promise linked-remote behavior, so add an
  explicit `--remote` target when migrating.
- `--project-ref` and `--linked` forms are deprecated in favor of `--remote`
  targeting; adapt link/query instructions according to the command's v3 help.
- Hosted mutations now require confirmation; do not add `--yes` automatically.
  Keep intentional user approval for migration application.
- Configuration precedence and `SUPABASE_*` environment handling changed.
  Review variable names without printing secret values.
- No tracked `supabase/config.toml` exists in this snapshot; do not generate a
  new local-stack configuration just to upgrade the CLI.

Verify version/help and script targeting offline. Remote linking, migration
listing, SQL fixtures and database changes require an explicit operational task.

### TypeScript 7 And ESLint 10: Blocked, Not Forgotten

Registry peers at audit time:

- `eslint-config-next@16.5.3` and `typescript-eslint@8.77.0` both require
  TypeScript `>=4.8.4 <6.1.0`; TypeScript 7.1.2 is outside that range.
- Next's latest config admits ESLint `>=9`, and latest typescript-eslint admits
  ESLint 10, but its React/import/accessibility plugin dependencies do not:
  `eslint-plugin-react@7.37.5` admits through `^9.7`,
  `eslint-plugin-import@2.32.0` through `^9`, and
  `eslint-plugin-jsx-a11y@6.10.2` through `^9`.

Retain TypeScript 6.0.3 and update ESLint to 9.39.5. Revisit these majors when
upstream peers support them. Replacing the lint stack to force ESLint 10 would
be a separate architectural/tooling decision, not a necessary security fix.

## Verification Results And Test Gaps

| Check                            | Result                                                                                          |
| -------------------------------- | ----------------------------------------------------------------------------------------------- |
| Initial `git status --short`     | Clean worktree.                                                                                 |
| `npm ls --depth=0`               | Direct installed versions match the manifest.                                                   |
| `npm ls --all --json`            | Failed: invalid TypeScript peer through pinned typescript-eslint. Not fixed by the test change. |
| `npm run check`                  | Typecheck, ESLint and Prettier passed on installed versions.                                    |
| Initial `npm run test:coverage`  | 599 passed, one failed, across 127 files.                                                       |
| Coverage run after the clock fix | **600 passed, 127 files passed**.                                                               |
| `npm audit`                      | Failed with the 40 affected names described above.                                              |
| `npm audit --omit=dev`           | Failed with 31 affected names.                                                                  |

The failing test was
`lib/db/enableBankingConnections/completeConnection.test.ts`:
`clears pending data after owner-confirmed completion`. Its fixture consent
expired on 2026-12-01, while the implementation correctly validates it against
the current clock. The suite now fixes time to 2026-10-04 and restores real
timers after each test. Production expiration checks remain unchanged.

Current diagnostic coverage:

| Metric     | Coverage |
| ---------- | -------- |
| Statements | 63.88%   |
| Branches   | 60.27%   |
| Functions  | 66.12%   |
| Lines      | 64.01%   |

This is not whole-repository coverage: configured inclusion targets `lib/**/*.ts`
and `app/**/*.ts`, not every unimported TSX component, `components/`, `scripts/`
or root Proxy. Some imported TSX files appear in the report, but that does not
make the denominator exhaustive.

Risk-prioritized gaps before or alongside upgrades:

1. `lib/models/minilm.ts` and model discovery orchestration have 0% coverage.
   The route mocks discovery, so 600 passing tests do not prove model runtime
   compatibility. Add adapter tests and a synthetic offline smoke check.
2. Supabase current-user, authenticated server and service-role factories have
   little or no coverage. Add ownership/allowlist rejection, cookie handling
   and elevated-client boundary tests when upgrading SSR.
3. Authorization start/callback orchestration, sign-out, and several standalone
   sync routes have 0% coverage. Test authenticated boundaries, state handling,
   redirects and sanitized failures with mocked provider/database calls.
4. `transactionReconciliations.ts` has 13.28% line coverage, with additional gaps
   in elevated category mutations, labels, leases and persistence upserts.
   Prioritize owner mismatch, race/failure paths and metadata preservation.
5. PDF tests execute real PDF.js with an empty synthetic PDF and test parser
   text fixtures separately. They do not prove successful extraction from a
   representative synthetic text PDF, protected-file handling or timeout cleanup.
6. XLSX serialization and report calculations have strong coverage
   (monthly export 98.06% lines); retain these tests as the upgrade gate.
   Domain rules have 93.19% line coverage, but percentages do not replace
   financial and ownership edge cases.
7. There is no browser/component test stack exercising all real UI primitives.
   Existing render tests and runtime mocks do not validate hydration, focus,
   calendar interaction, responsive charts or GPU behavior.

No build, app server, browser checks, migrations, live bank calls, linked SQL
tests, real report login or model downloads were run. A fresh `npm ci` was not
performed; installation lifecycle scripts and cross-platform native binaries
remain unverified. Dependency updates require repeating installation and checks.

## Proposed Small Upgrade Slices

1. **Repair the baseline test and retain this audit.** Only test clock and docs;
   no production behavior change.
2. **Patch framework and lint security.** Next/env/config 16.5.3, corrected
   PostCSS override, remove obsolete typescript-eslint pin, ESLint 9.39.5,
   Node 24 types and compatible lockfile refresh. Confirm `npm ls --all`.
3. **Modernize the test runner.** Vitest/coverage 5.1.2 and patched Vite;
   migrate tests/config only where necessary and compare coverage scope.
4. **Update React and UI dependencies.** React/dom/types, Base UI, query cache,
   calendar, charts, icons, Tailwind/merge/animations and shadcn. Split further
   if formatter or UI changes become noisy.
5. **Update Supabase application clients.** SSR and supabase-js together,
   with boundary tests; no database deployment.
6. **Migrate Transformers and native inference.** Adapter tests, offline smoke
   validation, install configuration and Linux packaging review in isolation.
7. **Update PDF/XLSX and remaining utilities.** Preserve parser limits and export
   contracts; update fflate, tsx and Prettier with targeted verification.
8. **Migrate operational tooling and CI.** Supabase CLI 3 scripts/docs, Actions,
   and an explicitly agreed Node/npm alignment. Do not mutate hosted resources.
9. **Re-audit the final tree.** Resolve remaining advisories via compatible
   parent updates; document any residual advisory with its exact dependency
   path, exposure, upstream fix and reason for deferral. No blanket exemptions.

After each relevant slice: inspect intended diff, run targeted tests,
`npm run check`, full `npm run test:coverage`, `npm ls --all`, and npm audit.
If deployment packaging needs `npm run build`, request explicit permission for
that command in this repository first; it also runs `prebuild` model preparation.
TypeScript 7 and ESLint 10 remain tracked blockers rather than forced installs.

## Evidence And Revalidation

- Local sources: `package.json`, `package-lock.json`, `.npmrc`,
  `.github/workflows/quality.yml`, `next.config.ts`, `tsconfig.json`,
  `vitest.config.ts`, library adapters and colocated tests.
- Registry checks: `npm outdated --json`, `npm outdated --all --json`,
  `npm audit --json`, `npm audit --omit=dev --json`, and package metadata from
  `https://registry.npmjs.org/` (`latest`, engines and peer dependencies).
- [Node release inventory](https://nodejs.org/dist/index.json).
- [Vitest 5 migration guide](https://vitest.dev/guide/migration/).
- [ESLint 10 migration guide](https://eslint.org/docs/latest/use/migrate-to-10.0.0).
- [Transformers.js 4 release](https://github.com/huggingface/transformers.js/releases/tag/4.0.0).
- [Supabase CLI 3 release and breaking changes](https://github.com/supabase/cli/releases/tag/v3.0.0).
- [Checkout release](https://github.com/actions/checkout/releases/tag/v7.0.1),
  [setup-node release](https://github.com/actions/setup-node/releases/tag/v7.2.0),
  [upload-artifact release](https://github.com/actions/upload-artifact/releases/tag/v7.0.2).

Re-query versions and advisories immediately before implementation. This dated
audit does not replace current feature documentation or authorize unrelated work.

## Completion Update — 2026-12-26

The planned dependency-maintenance work was completed and published in the
following 17 commits. This update supplements, and does not rewrite, the
2026-12-25 snapshot above. The original direct-package inventory had 37 entries;
the completed manifest has 38 after adding Vite explicitly for Vitest.

| Area                              | Completed work                                                                                                    | Commit                                     |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Test baseline                     | Fixed the date-dependent test clock and recorded the initial audit                                                | `67f7dd2`, `1f94742`                       |
| Framework and lint foundations    | Updated Next, lint peers, and PostCSS resolution                                                                  | `30bcdde`                                  |
| Test and UI dependencies          | Updated Vitest, React, interactive UI/query, and styling/shadcn batches                                           | `49008c9`, `f0ed00f`, `87d2a4d`, `6014132` |
| Supabase and model runtime        | Updated Supabase clients with adapter tests; migrated Transformers and native paths with tests                    | `b2619f8`, `b5d52b5`                       |
| Document and report tooling       | Updated PDF.js with a successful synthetic-PDF test, then Excel and CLI utilities                                 | `5590266`, `52572fd`                       |
| Operational and remaining tooling | Migrated Supabase CLI remote targeting, tested real SDK refresh offline, updated Prettier and patched transitives | `88031ee`, `1e0f32f`, `cd9f886`, `d18f5e1` |
| Runtime, CI, and final patch      | Updated runtime/CI configuration and completed the latest React Query patch                                       | `c95122f`, `caf551b`                       |

### Completed State And Verification

- Runtime: Node.js `24.24.0` and npm `11.21.3`. These were used for
  verification without changing the global Node/npm installation.
- Key resolved versions: Next and `@next/env` `16.5.3`; React and React DOM
  `19.3.1`; Vitest and `@vitest/coverage-v8` `5.1.2`; explicit Vite `8.4.6`;
  `@supabase/ssr` `0.12.7`; `@supabase/supabase-js` `2.121.0`;
  `@huggingface/transformers` `4.3.2`; `onnxruntime-node` `1.30.0`;
  `pdfjs-dist` `6.5.438`; `write-excel-file` `4.1.23`; `fflate` `0.8.4`;
  `tsx` `4.23.16`; and Prettier `3.10.3`. The final React Query version is
  `5.108.10`.
- All `621` tests in `132` files pass; the global check passes. Full and
  production npm audits report zero advisories, and `npm ls --all` is valid.
- A fresh `npm ci --ignore-scripts` passed. After that clean install, an
  offline CPU model smoke test on Node 24.24 produced two finite, normalized
  384-dimensional vectors.
- The final `npm run build` passed. Its inspected macOS-produced trace totals
  `183.34 MiB`, containing four model artifacts and exactly the
  Linux x64 `napi-v6` pair: `libonnxruntime.so.1` and
  `onnxruntime_binding.node`. Only
  `api/category-rules/discover` includes the model in its trace.

Coverage is `66.48%` lines, `66.51%` statements, `69.09%` functions, and
`61.99%` branches. It remains scoped to the configured coverage targets, not a
whole-repository measure.

### Deferred Work And Verification Limits

- npm 12, TypeScript 7, and ESLint 10 were not installed. npm 12 remains
  deferred given Vercel's documented npm 8–11 support and the newer install
  policy. Node 26 types were not selected for the Node 24 runtime.
- The TypeScript 7 status needs precision: Next 16.5.3 documents a TypeScript
  CLI route and side-by-side TypeScript 6/7 aliases, and its shared config
  supports TypeScript 7. That route was not tested here. Directly replacing
  the current root TypeScript with 7 remains incompatible with the installed
  `eslint-config-next@16.5.3` and `typescript-eslint@8.77.0` peers, both of
  which require TypeScript `<6.1`; their parser also imports the TypeScript 6
  API. ESLint 10 remains deferred because the React, import, and accessibility
  plugins admit ESLint only through 9. Supporting it requires compatibility
  and rule-equivalence work, not `--force` or `--legacy-peer-deps`.
- Current `npm outdated` entries are limited to `@types/node` `26.6.12`
  (Node 26 types intentionally not selected; Node 24 types are `24.19.5`),
  ESLint `10.17.0`, and TypeScript `7.1.2`; the latter two are deferred as
  above.
- Install lifecycle scripts were deliberately not run. The native smoke test
  demonstrates local CPU inference, not packaged Linux invocation. The listed
  Linux artifacts came from a macOS-produced trace; Darwin and Windows ONNX
  binaries were not in it. The trace size excludes optional platform packages
  not installed locally.
- Hosted CI and deployment status were not verified. No app server, browser,
  live bank, database, SQL, migration, or remote configuration checks were
  performed. The Proxy cache-header behavior remains mocked in tests.
- The project-specific `onnxruntime-node-install` npm option still warns under
  npm 11. The user's global npm email warning was left untouched.

The completion checks establish the local tested state above, not a security
certification or proof of hosted deployment behavior.
