# Architecture

Payra has a React/TypeScript TanStack Start application in `ui/`, a Rust/Axum API
and separate SMS scheduler binary in `server/`, and a Kotlin Android sender in
`android-gateway/`. The API and scheduler share PostgreSQL via SQLx. Use Bun for
UI tooling. See [system design](system-design.md) for product rules,
[API reference](apis.md) for HTTP and WebSocket contracts, and
[Android gateway](android-gateway.md) for the device runtime.

## Current state

Implemented:

- Google authorization-code login, account creation/reuse, P-256 browser keys,
  separate access/refresh JWTs, signed rotation/reuse revocation, and signed logout.
- Local access-JWT middleware without session-table reads, protected
  `GET /api/profile`, shared terminal Query/Mutation auth-error handling, and
  session-ended tab synchronization.
- Google-initialized name/avatar, a randomly selected media-hosted cover, and shared
  profile reads for the sidebar and modal. Later sign-ins preserve saved values.
- BoardUI name and preset-cover editing, optional Garage-backed avatar uploads,
  and account deletion with a browser-key proof and best-effort avatar removal.
- Full source-owned BoardUI sidebar, independent account skeleton/email/retry UI,
  theme controls, and one mounted signed-logout hook.
- Client-rendered `_protected` layout with a local browser-session check before
  entry. Profile and contact data load independently after entry.
- **Schedule SMS** uses account-scoped saved contacts and persists one queued
  job per recipient and send time. Each account can save up to 30 contacts.
- A separate Rust scheduler wakes the Android gateway when an SMS is due.
  Android claims one job, sends it through the selected SIM, reports the result,
  and waits for Payra's acknowledgment before taking another job.
- **Messages** reads account-scoped history with server-side search, filters,
  sorting, and pagination. It supports queued edits, individual and bulk
  deletion, and starting a new draft from an eligible job.
- PostgreSQL 18 Compose service and migrations for accounts, sessions, profiles,
  SMS recipients, jobs, and send attempts.

Deferred:

| Area | Current boundary |
| --- | --- |
| Header/mobile navigation | `Header.tsx` is an unused stub; no integration or mobile drawer. |
| Workspace/settings/support | Sidebar UI is installed; product actions are not connected or persisted. |
| Profile | No standalone `/profile` page, avatar cropping tools, or custom cover uploads. |
| Sign-in routing | Redirecting signed-in browsers away from `/login` and requiring sign-out before a new login are planned, not enforced yet. |
| Product pages | `/` is a public placeholder and `/analytics` is a page shell. `/billing` shows preview packs for beta users. Checkout, payments, and consent remain planned. |
| Scheduling safeguards | Idempotent schedule submissions and carrier delivery receipts are deferred. |
| Deployment/hardening | No application Dockerfiles/Caddy stack, migration subcommand, auth rate limits, or automated auth regression coverage. |

No request-session tracker, per-login generation, additional cancellation
controller, or session-started notification is part of this design.

## Local development

Prerequisites: Bun, Rust, Docker Compose, and a PostgreSQL-capable SQLx CLI.
Migrations use PostgreSQL 18's `uuidv7()`.

From the repository root:

```bash
cp -i server/.env.example server/.env
cp -i ui/.env.example ui/.env
docker compose up -d db
```

| File | Local settings |
| --- | --- |
| `server/.env` | Example `DATABASE_URL`, `BIND_ADDR=127.0.0.1:8000`, `UI_ORIGIN=http://localhost:3000`, `API_ORIGIN=http://localhost:8000`, required `MEDIA_BASE_URL`, Google client ID/secret, distinct access/refresh JWT secrets, and optional `GATEWAY_API_KEY_SHA256` for Android. |
| `ui/.env` | The same public client ID as `VITE_GOOGLE_CLIENT_ID`; `VITE_API_URL=http://localhost:8000`. |

Generate each JWT secret independently, for example with `openssl rand -base64 32`,
and retain both across restarts. Never put server secrets in `VITE_` variables.
Configure the Google Web client's authorized frontend origin with the matching
client ID. [Google client setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)

`MEDIA_BASE_URL` is the browser-facing read URL for shared profile images, not
Garage's authenticated S3 endpoint. The local example uses
`http://payra-presets.web.garage.localhost:3902`; use the public HTTPS media URL
on the VPS. Seed the bucket root with `default-profile.webp` and `cover-1.webp`
through `cover-3.webp` from `ui/public/profile/`. Payra does not need Garage
credentials to display these assets.

The local Garage Compose service expects `payra-media/.env` and
`payra-media/garage.toml` to be supplied locally. Both files are ignored by Git.

To enable **avatar uploads** locally, use the running `payra-media` Compose
project. From the repository root:

```bash
docker compose -f payra-media/compose.yaml exec garage /garage bucket create payra-avatars
docker compose -f payra-media/compose.yaml exec garage /garage key create payra-avatar-app
docker compose -f payra-media/compose.yaml exec garage /garage bucket allow payra-avatars --read --write --key payra-avatar-app
docker compose -f payra-media/compose.yaml exec garage /garage bucket website --allow payra-avatars
```

The key creation command prints a secret; put it only in `server/.env`. Set the
five avatar settings shown in `server/.env.example`, using that bucket's key, not
the preset or administrative key. The signing region defaults to `garage`;
override `AVATAR_S3_REGION` if it differs in your Garage config. With no
`AVATAR_S3_ENDPOINT`, uploads and automatic avatar removal are disabled. The
local bucket website exposes photos to anyone with their URL. Use a disposable
account when testing [account deletion](auth.md#delete-account).

From `server/`, apply migrations and start Axum; both load its `.env`:

```bash
sqlx migrate run
cargo run
```

`cargo run` starts the `payra` API and does not migrate automatically.
`GET http://127.0.0.1:8000/health` returns 200 when its database check succeeds,
or 503 when the two-second check fails/times out.

For SMS sending, run the scheduler separately from `server/` against the same
`DATABASE_URL`:

```bash
cargo run --bin sms_scheduler
```

Run the API with the gateway key digest configured and give the phone a reachable
API URL; the default loopback bind is for local browser access. See
[gateway setup and testing](android-gateway.md#local-testing-and-release-work).

In another terminal, from `ui/`:

```bash
bun install
bun --bun run dev
```

Open `http://localhost:3000/login`. Use `localhost` consistently for browser-facing
URLs, even though services bind to loopback. Requests are credentialed/cross-origin;
Vite has no `/api` proxy. CORS allows the configured UI origin, GET/HEAD/POST/
PATCH/PUT/DELETE, content type, and `X-Requested-With`. Shared Origin middleware
requires the exact UI origin and `X-Requested-With: XmlHttpRequest` on browser
writes. GET/HEAD may omit Origin but reject a mismatching supplied value; CORS
handles preflight. The Android routes are mounted separately and use bearer-key
authentication.

Browser signing needs Web Crypto, IndexedDB, and Web Locks in a secure context.
Cookies remain `Secure` locally; use HTTPS/matching origins if the browser rejects
them on localhost. Production requires public HTTPS origins.

## Server layout

```text
server/
├── migrations/                 Accounts, sessions, profiles, recipients, jobs, attempts
└── src/
    ├── main.rs                 Environment, Tokio, API startup, API origin
    ├── config.rs               Required settings and optional avatar/gateway settings
    ├── db.rs                   Shared SQLx pool
    ├── router.rs               Public/protected groups and CORS
    ├── state.rs                Shared state and pool extraction
    ├── bin/sms_scheduler/      Separate process for queue timing and work notices
    └── modules/
        ├── mod.rs
        ├── auth/
        │   ├── mod.rs
        │   ├── routes.rs       Google login and auth route registration
        │   ├── repository.rs   Account/session SQL
        │   ├── google.rs       Code exchange and ID-token verification
        │   ├── tokens.rs       JWT issuance/verification
        │   ├── middleware.rs   Local access verification
        │   ├── browser_key.rs  Public-key validation
        │   ├── cookies.rs
        │   ├── proof.rs        ES256 purpose/URL/hash verification
        │   ├── refresh.rs      Rotation and reuse revocation
        │   └── logout.rs       Signed/idempotent logout
        ├── health/
        │   ├── mod.rs
        │   └── routes.rs       Database health
        ├── profile/
        │   ├── mod.rs
        │   ├── routes.rs       Profile reads, updates, and route registration
        │   ├── repository.rs   Account-scoped SQL and transaction locks
        │   ├── presets.rs      Shared cover catalog and fallback avatar
        │   ├── avatar.rs       Validate, re-encode, and publish an upload
        │   ├── avatar_storage.rs  Scoped Garage client and best-effort deletes
        │   └── deletion.rs     Browser proof and account deletion
        └── sms/
            ├── routes.rs       Browser scheduling and recipient route registration
            ├── jobs.rs         Browser job history, edits, and deletion
            ├── recipients.rs   Saved contact CRUD and validation
            ├── repository.rs   Account-scoped writes, claims, and queue notification
            ├── gateway.rs      Gateway authentication, WebSocket, claim and result routes
            ├── results.rs      Attempt acknowledgment and retry policy
            ├── scheduling.rs   Shared message and time validation
            └── ...             Phone normalization and SMS part counting
```

`main.rs` supplies the pool, Google verifier, token signer, origins, media base
URL, and optional avatar storage through `AppState`. The auth proof verifier combines the API
origin with its purpose-specific refresh, logout, or deletion path. Access
middleware receives only the signer, not the database pool. Profile reads,
name/cover edits, and avatar uploads do not check the session table. Preparing
and authorizing account deletion do.

Keep Rust modules feature-oriented: `routes.rs` handles HTTP, `repository.rs`
handles SQL, and feature functions own full transaction boundaries. Keep shared
infrastructure separate from recipient, scheduling, gateway, and future billing
logic.

## UI layout

Current application structure; generic BoardUI files are abbreviated:

```text
ui/src/
├── router.tsx                       Query/router integration and auth handler
├── routeTree.gen.ts                  Generated; do not edit
├── routes/
│   ├── __root.tsx                   HTML and global styles
│   ├── index.tsx                    / placeholder
│   ├── login.tsx                    /login
│   └── _protected/
│       ├── route.tsx                Browser-session check, Sidebar, Outlet, Toaster
│       ├── analytics.tsx            /analytics
│       ├── billing.tsx              /billing — Buy Credits shell
│       └── messages/
│           ├── index.tsx            /messages — Messages
│           └── new.tsx              /messages/new — Schedule SMS
├── modules/
│   ├── layout/
│   │   ├── Sidebar.tsx              Payra navigation/composition
│   │   └── Header.tsx               Unused stub; deferred
│   ├── auth/
│   │   ├── GoogleSignInButton.tsx
│   │   ├── AccountMenu.tsx          Profile state and signed logout
│   │   ├── api.ts                   Existing Google login request
│   │   ├── refresh.ts
│   │   ├── logout.ts
│   │   ├── use-logout.ts            Action and private tab-sync hook
│   │   ├── handle-auth-failure.ts
│   │   └── ...                     Browser keys, storage, proofs, events
│   ├── profile/
│   │   ├── ProfileModal.tsx         Profile and separate editors/dialogs
│   │   ├── queries.ts               Profile and preset reads/cache keys
│   │   └── mutations.ts             Profile writes and deletion cleanup
│   ├── analytics/
│   │   └── AnalyticsPage.tsx        Initially empty
│   ├── messages/
│   │   ├── MessagesPage.tsx         BoardUI table, filters, and independent loading
│   │   ├── MessageDrawer.tsx        SMS details and queued edits
│   │   ├── DeleteSelectedMessages.tsx  Bulk deletion confirmation and results
│   │   ├── ScheduleMessagePage.tsx  Scheduling form and submission feedback
│   │   ├── queries.ts              Session-scoped saved contacts and job pages
│   │   └── mutations.ts            Contact and job writes with cache refresh
│   └── billing/
│       └── BuyCreditsPage.tsx       Empty credits shell
├── components/                      Source-owned BoardUI application/base/foundations
├── shared/api/
│   ├── client.ts                    Bare Axios client
│   └── request.ts                   Protected requests and access recovery
├── integrations/tanstack-query/      Query defaults and devtools
├── styles.css
├── styles/                          BoardUI theme/globals/typography
└── utils/                           Generic UI helpers
```

### Ownership and future routes

| Location | Responsibility |
| --- | --- |
| `routes/` | URLs, parameters/search validation, route configuration, arranging module components. |
| `modules/layout/` | Payra-specific sidebar/header composition and navigation. |
| `modules/<feature>/queries.ts` | Read requests, reusable query options, and cache keys. |
| `modules/<feature>/mutations.ts` | Write requests and cache updates when writes exist. |
| `modules/<feature>/*.tsx` | Feature UI with independent loading/error states. |
| `components/` | Generic BoardUI blocks/primitives; not Payra HTTP behavior. |
| `shared/api/`, Query integration, `router.tsx` | Transport, refresh coordination, retry defaults, and shared auth-error registration. |

`auth/api.ts` stays for Google login. Feature queries and mutations use the shared
protected request helper. The SMS module keeps schedule-response parsing and
error mapping in `schedule-api.ts`.

The sidebar order is **Schedule SMS** (`/messages/new`), **Messages** (`/messages`),
**Analytics** (`/analytics`), then **Buy Credits** (`/billing`). They share the
pathless protected layout. Trailing slashes are normalized for sidebar selection.

- **Schedule SMS** loads the full saved-contact list into a session-scoped
  TanStack Query cache. Search and 10-per-page contact pagination run locally.
  Contact writes update the cache, and a server-side limit rejection refetches it.
  The form sends UTC instants from the `Asia/Dhaka` picker. It uses a BoardUI
  spinner while saving, a compact bottom-end success toast, and inline errors
  for rejected or unconfirmed saves.
- **Messages** queries `GET /api/sms/jobs` independently of the sidebar and
  profile. TanStack Query caches each combination of session, search, filters,
  order, and page. Searching is debounced; uncached requests put BoardUI
  skeletons in the table body. The details drawer shows the full SMS and eligible
  jobs can seed a fresh Schedule SMS draft using the stored phone number and
  message. The draft selects a matching saved contact or offers to add the
  number. Edit and Delete refresh history after the request. Bulk deletion
  uses the same route for each job and refreshes history once per batch.

`/profile` and `/recipients` remain planned protected
pages; pricing and `/consent/:token` are planned public pages. Add read/write files
only when needed. The existing profile API does not mean a `/profile` page exists.

### Rendering and sidebar

`_protected/route.tsx` arranges `Sidebar`, `<Outlet />`, and `Toaster` with
`ssr: false`. Its `beforeLoad` redirects to `/login` if local browser session
metadata is missing or unreadable. Once the layout loads, the account and saved
contact queries render independently with their own loading and error states.
Browser session metadata only controls routing; Axum verifies access JWTs for
protected data.

The full BoardUI sidebar keeps animated collapse, `Cmd/Ctrl+K` navigation search,
theme controls, and popovers. Payra supplies actual navigation/account contents
through `modules/layout/Sidebar.tsx`. The top popover represents Payra; the bottom
shows real email/loading/unavailable state, Account Details, retry, and a red
BoardUI Sign out button without a branding footer. Account Details opens a
profile-only BoardUI modal with the saved avatar overlapping an edge-to-edge
cover halfway, the saved name/edit pen, and the read-only email. Failed avatar
images fall back to initials; missing/failed covers retain a semantic background.
A cover edit control sits at the cover's bottom-right, and a
red Delete account button sits at the modal's bottom-right. Avatar uploads depend
on storage configuration. There is no navigation rail.
One account instance mounts tab
synchronization. Header/mobile drawer are deferred. Support/Settings rows are
removed; installed workspace/settings examples are not saved product features.

Unused template image assets are removed. Generic fallback avatars/file icons
use initials/Remix icons; optional artwork can be supplied when actually needed.

Follow [BoardUI rules](../ui/AGENTS.md): installed components first, semantic
colors/composite typography, logical direction-aware layout, accessible controls,
and existing scroll-fade helpers. Install missing components with
`bunx boardui@latest add component-name`; do not replace the full sidebar with a
lookalike or migrate away from Biome.

Vite regenerates routes during development/builds. `generate-routes` currently
runs the same build as `build`, not a separate route-only generator.

## API and data

See the [API reference](apis.md) for registered routes. Health and auth routes sit
outside the browser access-JWT middleware; profile and browser SMS routes sit
inside it. SMS writes also check the active session inside the transaction.
Android routes are mounted separately with their own gateway key. Detailed
browser authentication and security boundaries are in [authentication](auth.md).

The profile/auth schema has `accounts`, `auth_sessions`, and
`profile_deletion_challenges`. Account deletion cascades to sessions, challenges,
and SMS records. An uploaded avatar's object key lives on the account; there is no
avatar cleanup table or polling. First login saves the verified Google name/photo
or `Account`/the default avatar and randomly selects one of three covers. Shared
asset URLs use `MEDIA_BASE_URL`. Later logins update email only; existing saved
URLs are not rewritten. Keep the bundled source files for seeding and for older
accounts that still reference them. No separate Google-default/override columns
are stored.

### SMS scheduling and dispatch

| Table | Responsibility |
| --- | --- |
| `sms_recipients` | Saved contacts with a normalized Bangladeshi mobile number, optional name, and unique `(account_id, phone)`. Recipient writes lock the account before the session and serialize the 30-contact cap check. |
| `sms_jobs` | One SMS per recipient and scheduled instant, scoped to the owning account. Stores the phone and text, scheduled `send_at`, current `next_attempt_at`, six-hour `send_by`, and current status. The list looks up the current contact name by account and stored phone number. |
| `sms_attempts` | One current or latest attempt row per job: attempt number, claim time, and optional result. A partial unique index permits only one open claim across the queue. A new attempt replaces the previous attempt details. |
| `sms_credit_balances` | Available and reserved credits for an account and expiry date. Each credit-backed job records the balance that funded it and the credits it still holds. |

1. **Save.** `POST /api/sms/jobs` verifies the account's selected recipients and
   reserves credits and writes the full recipient × send-time batch in one transaction. The
   transaction publishes `sms_jobs_changed` on commit. Initially
   `next_attempt_at` equals `send_at`.
2. **Wake.** `sms_scheduler` listens for `sms_jobs_changed` and wakes both the
   send task and the expiry task. Each task has its own timer and checks the
   queue on startup and reconnect. When work is due, the send task publishes
   `sms_work_available`.
   Axum relays a `work_available` notice over the gateway WebSocket. A notice
   does not change job status. Axum also checks for work or an outstanding
   assignment when the phone connects. The scheduler expires queued jobs at
   `send_by` and settles their held credits even while the phone is offline.
3. **Claim and send.** The gateway HTTP claim transaction returns the existing
   open assignment or claims the earliest eligible job within its send window,
   marks it `sending`, and records the attempt. Claims and results are
   serialized for the single gateway with a PostgreSQL advisory transaction
   lock. Android saves the claim in Room before sending through the configured SIM.
4. **Report.** Axum commits the outcome before returning an acknowledgment for
   the matching job and attempt. Android keeps the pending report until that
   acknowledgment arrives. A matching report replay returns the same
   acknowledgment while the attempt is current. If a first `failed`, `partial`,
   or `unknown` result can retry within `send_by`, the transaction returns the
   job to `queued`, updates `next_attempt_at`, and wakes the scheduler. A
   terminal result settles the reservation in the same transaction.

Browser edits and deletes check the live session and ownership in the same
transaction that locks the job. An edit applies only while it is queued and
within its window. Changing the send time updates `send_at`, `next_attempt_at`,
and `send_by` together. Changing the message adjusts the held credits by the
part-count difference. Delete cascades to the linked attempt, releases queued
reservations, and rejects jobs that are sending. An edit that moves the time or
a delete of a queued job notifies the scheduler on commit.

The [system design](system-design.md#message-lifecycle) defines the implemented
statuses and how a send result differs from a delivery receipt.

### Planned product work

Verify checkout with the provider, then confirm the order and grant credits
once in one database transaction. Reconcile delayed provider notifications.
Use exact integer minor units for payment amounts. Beta credit reservations and
settlement are described in the [system design](system-design.md#credit-lifecycle).

Recipient consent, delivery receipts, and production deployment remain future
work. See [launch checks](system-design.md#launch-checks).

## Profile implementation TODO

Checked items are implemented in code, not necessarily live-verified.

### 1. Google defaults and profile read

- [x] Capture optional name/photo claims from the verified Google identity; retain
  default name/avatar and failed-image initials fallbacks.
- [x] Add required `name`, `avatar_url`, and `cover_url` columns for fresh
  development accounts; initialize them at account creation, without a backfill.
- [x] Preserve saved name/avatar/cover on later sign-ins by updating email only.
  Keep email read-only.
- [x] Return the saved profile through `GET /api/profile`.
- [x] Render the saved profile in the sidebar and modal through the existing
  shared account query, without blocking page rendering.
- [ ] Manually verify first login, default assets, failed photos, reloads,
  repeat sign-ins, and switching accounts.

### 2. Name editing and preset covers

- [x] Host the shared default avatar and three covers in the local Garage preset
  bucket; use `MEDIA_BASE_URL` for new accounts and randomly choose a cover.
- [ ] Update existing bundled URLs without changing Google avatar URLs before
  removing the old serving paths.
- [x] Use one server catalog for defaults, listing covers, and resolving `cover_id`.
- [x] Add `PATCH /api/profile` for name and cover with input validation, account
  scoping and the shared Origin check, without session-table reads.
- [x] Add BoardUI name and cover editors with Save/Cancel, pending/error states,
  and shared profile-cache updates from successful save responses.
- [x] Keep profile UI, `queries.ts` and `mutations.ts` in `ui/src/modules/profile/`,
  with route composition and generic BoardUI components separate.

### 3. Self-hosted Rust media service and avatar uploads

- [x] Pilot self-hosted Garage, a Rust-based S3-compatible store, for local
  preset image uploads and reads. Payra will own media validation and processing.
- [ ] Deploy Garage alongside Payra on the VPS with persistent storage, HTTPS
  reads, private S3 access, quotas, off-VPS backups, monitoring, and a tested
  restore procedure.
- [x] Use a separate avatars bucket and scoped key; the browser does not receive
  S3 credentials or control the object key.
- [x] Add access-JWT-only `PUT /api/profile/avatar` with bounded image input/
  decoding and WebP output. Save the display URL and owned object key after
  Garage accepts the file.
- [x] Add BoardUI file selection, preview, pending/errors, and profile-cache updates.
- [x] After the new profile commits, try deleting the replaced object in the
  background with one retry. Failed cleanup can leave an unused file.
- [ ] Add photo cropping only if needed. Measure upload and idle storage resource use.
- [ ] Verify image and video upload/delete support in the media service and
  document future video integration; this stage enables avatars, not a new
  product video-upload feature.

### 4. Account deletion

- [x] Require inline confirmation in the BoardUI profile footer, without a Google prompt.
- [x] Verify a browser-key proof and a nonce bound to the current active Payra
  session before deleting.
- [x] Delete the account, sessions, challenges, and SMS records in one DB transaction.
  After commit, attempt to delete the current uploaded avatar with one retry.
  Never delete shared presets or Google photos.
- [x] Clear cookies and use the existing browser-key/cache and session-ended
  cleanup without new session tracking.
- [ ] Publish a backup expiry/deletion policy before production, including
  retention of SMS records in backups and future billing records.

### 5. Manual verification

- [ ] Verify Google defaults/missing claims, fresh-account initialization, read-only
  email, edit persistence across sign-ins, preset validation, and sidebar/modal
  cache consistency.
- [ ] Check account isolation, avatar validation/limits, service outages,
  interrupted/replaced uploads, concurrent edits, and best-effort removal.
  A failed removal must not undo a saved profile change.
- [ ] Verify browser-proof and active-session checks, deletion across all
  sessions/tabs, stale JWT rejection for sensitive actions, concurrent work,
  best-effort avatar removal, retention disclosures, and empty-account re-registration.

## Docker and VPS

The root Compose runs PostgreSQL; `payra-media/compose.yaml` runs the local Garage
pilot. Production deployment is planned:

- Same-origin HTTPS through Caddy, `/api/*` forwarded unchanged to Axum,
  including the gateway WebSocket upgrade. Run the UI, API, `sms_scheduler`,
  database, and one-shot migrations as separate deployment roles.
- Explicitly configure/verify a compatible TanStack Start static/SPA output before
  serving client files plus page fallbacks through Caddy. Current `tanstackStart()`
  configuration does not establish that deployment; route-level `ssr: false` is
  not a whole-app static build. If retaining Start's server runtime, route page
  requests to it instead. Do not deploy only client assets and assume it works.
- Use internal database DNS, a PostgreSQL health check, persistent volumes,
  backups/restore checks, multi-stage non-root images, secret env files excluded
  from build contexts, and runtime server secrets. The public Google ID is a UI
  build input; public API/proof URLs must match HTTPS deployment.
- Run Garage with private S3 access and a Caddy HTTPS read endpoint. Keep shared
  presets separate from uploads, set bucket quotas, and verify restart
  persistence, MP4 seeking, resource use, and off-VPS backup restore.
- Add structured diagnostics, bounded provider calls, graceful shutdown, and
  queue/unknown-outcome monitoring without logging secrets, proofs, message bodies,
  or full phone numbers.

## Verification and merge checklist

During gateway integration, the operator confirmed that a scheduled SMS arrived
on a real phone and Android received Payra's acknowledgment. This verifies one
schedule-to-send path; the [gateway release checks](android-gateway.md#local-testing-and-release-work)
and [auth/profile checks](auth.md#manual-verification) still apply.

Run from `ui/`:

```bash
bun run typecheck
bun run check
bun --bun run build
```

`bun run fix` applies safe fixes/formatting; review changes. `lint` and `format`
check their respective rules. From `server/`:

```bash
cargo fmt --check
cargo clippy --all-targets -- -D warnings
```

Before merging:

- [ ] Fix UI lint/formatting without stripping BoardUI or adding unrelated auth.
- [ ] Rerun the full UI checks/build; rerun backend checks if backend changes.
- [ ] Complete [auth/profile manual checks](auth.md#manual-verification), including
  direct visits, expiry, two tabs, logout ordering, transient errors, and switching
  accounts.
- [ ] Verify Messages account isolation, pagination
  and filters, and that a real job's saved status appears in the list.
- [ ] Verify queued edits, a claim racing an edit or delete, bulk deletion with
  a partial result, and Reschedule after the contact has been removed.
- [ ] Review intended files; exclude real environment/browser secrets, build
  output, and unrelated user work.
- [ ] Commit/merge only when requested and checks are accepted.
