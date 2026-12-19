# Our Turntable

The product lives at [ourturntable.com](https://ourturntable.com).

A mobile-first shared library for a household's physical vinyl records.

## Requirements

- Node 26 LTS
- pnpm 12
- Docker
- Supabase CLI 3.7 (installed as a project dependency)

## Local setup

```bash
cp .env.example .env.local
pnpm install
pnpm db:start
pnpm exec supabase status
```

Copy the local publishable and secret keys into `.env.local`, then:

```bash
pnpm db:reset
pnpm dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Confirmation and reset emails appear in Mailpit at [http://127.0.0.1:54324](http://127.0.0.1:54324).

Reset and fixture commands refuse to run against a non-local database.

## Two-browser testing

1. Create account A, confirm the email in Mailpit, and create a household.
2. Invite account B by email and copy the link.
3. In a second browser profile, create account B, confirm, and open the invite link.
4. Add a record with a B-side track on A. Search for the song on B.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm db:test
pnpm test:int
pnpm build
pnpm test:e2e
```

From M2, run the worker with `pnpm worker`. Catalog and vision adapters default to fakes. Paid calls stay off unless `PAID_CALLS_ENABLED=true`.

## Phone testing

Use Tailscale Serve for HTTPS on a real phone. Do not claim device results without recording them in `docs/DEVICE_TESTING.md`.
