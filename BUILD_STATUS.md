# Build status

The app now uses Vercel for hosting, Neon-compatible Postgres, application sessions, and local or Vercel Blob scan storage. Automated checks below were re-run locally on 18 Dec 2026 after that migration. Nothing has been deployed to Vercel or Neon.

## Automated
- `pnpm lint`: pass
- `pnpm typecheck`: pass
- `pnpm test`: 26 unit tests pass
- `pnpm db:test`: privilege and isolation SQL checks pass
- `pnpm test:int`: 4 integration tests pass (household create/search/isolation, idempotent save, invite accept/replay)
- `pnpm build`: pass
- `pnpm test:e2e`: 9 Playwright tests pass on desktop Chromium, iPhone 14 WebKit, and 320px Chromium (landing overflow, sign-in overflow, signed-in add + song search)

## Manual
- Browser check: landing, sign-up, sign-in, create household, manual add of Night Ferry, song search showing `Night Ferry • The Buoys • B2 • Drawer 3`, and the household page.
- Physical phone checklist: not run. See `docs/DEVICE_TESTING.md`.
- S6 100-record pilot: not run.
- Mailpit H1 sign-up/verify journey: not automated; local confirmation still uses Mailpit.

## Known issues
- SQL privilege tests cover grants, function security, and owner/member/outsider/removed-member album reads. Broader invite and scan matrices still rely on integration tests.
- Playwright does not yet drive camera capture, barcode scanning, or a two-browser invite join.
- MusicBrainz and OpenAI live calls are not used in CI. Local defaults in `.env.example` are fake adapters with paid calls off.
- Vercel Hobby cron is daily. `vercel.json` requests a one-minute job sweep, which needs a Pro plan. Capture and enrichment still start jobs with `after()`.
- Hosted Neon, Vercel Blob, SMTP, and the Vercel project still need to be created by the operator.
