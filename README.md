# Payra

Schedule SMS and forget about forgetting. Built for customers in Bangladesh.

## Current scope

Payra currently implements Google sign-in, browser-key-bound sessions, signed
refresh/logout, and account profiles. **Schedule SMS** saves jobs for selected
contacts and send times. The Rust scheduler wakes the Android gateway, which
claims jobs, sends SMS through its selected SIM, and reports the outcome to
Payra. An end-to-end send and result acknowledgment were verified on a real
phone.

**Messages** reads account-scoped jobs and their current statuses, 10 per page.
The table supports search, filters, sorting, viewing the full message, and
starting a fresh schedule from an eligible job. Queued jobs support message and
time edits. Jobs outside the Sending status can be deleted individually or
in batches on the current page. Credits, payments, recipient consent, and
production deployment are planned.
Analytics and Buy Credits are page shells.

## Applications

- `ui/`: React, TypeScript, TanStack Start/Router/Query, BoardUI, Tailwind CSS, and
  Biome. Use Bun.
- `server/`: Rust/Axum modular monolith with SQLx and PostgreSQL.
- `server/src/bin/sms_scheduler/`: Separate Rust process that watches the SMS queue.
- `android-gateway/`: Kotlin/Jetpack Compose gateway that sends scheduled jobs through a SIM.
- `compose.yaml`: PostgreSQL 18 for local development; not a full deployment stack.

## Development

Follow [local setup](docs/architecture.md#local-development) for PostgreSQL,
migrations, environment settings, Google credentials, and application commands.
Do not commit real `.env` files or copy cookies, proofs, private keys, or tokens
into issues/logs.

## Documentation

| Guide | Purpose |
| --- | --- |
| [Architecture](docs/architecture.md) | Local setup, components, data ownership, and deployment. |
| [System design](docs/system-design.md) | Current SMS lifecycle, product roadmap, and launch criteria. |
| [API reference](docs/apis.md) | Browser and Android gateway routes. |
| [Android gateway](docs/android-gateway.md) | Gateway setup, sending, reporting, and release work. |
| [Authentication](docs/auth.md) | Login, profiles, signed refresh/logout, and manual checks. |

Implementation does not imply browser verification. See the
[merge checklist](docs/architecture.md#verification-and-merge-checklist) before
committing or merging.
