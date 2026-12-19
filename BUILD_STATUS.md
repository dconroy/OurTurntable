# Build status

The app now uses Vercel for hosting, Neon-compatible Postgres, application sessions, and local or Vercel Blob scan storage. Automated checks below were re-run locally on 18 Dec 2026 after that migration. Production was redeployed on 19 Dec 2026. `https://our-turntable-dge7.vercel.app/api/health` returns ok, and the dummy account can sign in.

## Artwork and redesign — 19 Dec 2026
- Production Neon migrations `202612190002_album_cover.sql` and `202612190003_catalog_cover.sql` applied on 19 Dec. The redesigned build includes the `archive.org` image redirect policy required for real covers.
- Local integration checks confirm catalog UUID handling and later artwork enrichment for an existing release without duplicate tracks or changing the copy’s confirmed release.
- Verified and attached 41 release-group cover links to the 56-album demo household. No pressings or copies changed. Fifteen ambiguous, unmatched or unavailable results remain without art. Removed the empty duplicate in production and confirmed the selected household retains 56 albums and 56 copies.
- Follow-up record-shop styling and household cover previews are local only. Build, lint, typecheck, 29 unit tests, SQL checks, four integration tests and nine browser tests passed, including selecting an existing household at 320px. Physical devices remain untested.
- Local Chromium preview using a read-only snapshot of the first 50 demo albums loaded 35 actual images. Artwork failures show generated sleeves. No physical-device testing. Manual lookup is best effort; a failed lookup leaves the saved album usable.

## Automated (19 Dec, redesign)
- All three browser projects verified a simulated 56-album library: 48 on page one, albums 49–56 on page two, and navigation back to page one.
- `pnpm lint`: pass
- `pnpm typecheck`: pass
- `pnpm test`: 29 unit tests pass
- `pnpm db:test`: privilege and isolation SQL checks pass
- `pnpm test:int`: 4 integration tests pass (household create/search/isolation, idempotent save, invite accept/replay)
- `pnpm build`: pass
- `pnpm test:e2e`: 9 Playwright tests pass on desktop Chromium, iPhone 14 WebKit emulation, and 320px Chromium (overflow, signed-in add, song search, list view, artwork success/failure and redirect policy)

## Manual
- Browser check: landing, sign-up, sign-in, create household, manual add of Night Ferry, song search showing `Night Ferry • The Buoys • B2 • Drawer 3`, and the household page. Production dummy sign-in works on `our-turntable-dge7.vercel.app`. The dummy household now has 56 manually added albums. Sign-in on the unused `our-turntable.vercel.app` project shows “Something went wrong.”
- Physical phone checklist: not run. See `docs/DEVICE_TESTING.md`.
- S6 100-record pilot: not run.
- Mailpit H1 sign-up/verify journey: not automated; local confirmation still uses Mailpit.

## Known issues
- SQL privilege tests cover grants, function security, and owner/member/outsider/removed-member album reads. Broader invite and scan matrices still rely on integration tests.
- Playwright does not yet drive camera capture, barcode scanning, or a two-browser invite join.
- MusicBrainz and OpenAI live calls are not used in CI. Local defaults in `.env.example` are fake adapters with paid calls off.
- Vercel Hobby cron is daily. `vercel.json` requests a one-minute job sweep, which needs a Pro plan. Capture and enrichment still start jobs with `after()`.
- Hosted Neon schema is applied and privilege checks passed. Production SMTP_HOST is a placeholder, so confirmation and reset email will not send. `ourturntable.com` DNS still points at GitHub Pages, so use the `vercel.app` URL until nameservers are updated.
