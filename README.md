<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/payra-banner-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/payra-banner.png" />
  <img alt="Payra — Write now. Send right on time." src="docs/assets/payra-banner.png" />
</picture>

# Payra

Personal SMS scheduling for Bangladesh. Schedule messages ahead of time, send through an Android SIM gateway, and track statuses and analytics.

## Repository

- `ui/` — React, TypeScript, TanStack Start/Router/Query, BoardUI, Tailwind CSS (Bun)
- `server/` — Rust/Axum API with SQLx and PostgreSQL 18
- `server/src/bin/sms_scheduler/` — Queue watcher and credit-expiry scheduler
- `android-gateway/` — Kotlin/Jetpack Compose SIM gateway app
- `compose.yaml` — Local PostgreSQL 18 service

## Local setup

See [Local development](docs/architecture.md#local-development) for environment variables, PostgreSQL migrations, Google OAuth setup, and run commands.

## Docs

| Guide | Purpose |
| --- | --- |
| [Architecture](docs/architecture.md) | Setup, module layout, deployment, and merge checklist |
| [System design](docs/system-design.md) | SMS lifecycle, credits, roadmap, and launch criteria |
| [API reference](docs/apis.md) | Browser and Android gateway endpoints |
| [Android gateway](docs/android-gateway.md) | Device setup, sending, and reporting |
| [Authentication](docs/auth.md) | Google login, browser-key sessions, and profiles |
