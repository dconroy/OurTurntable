# Build status

M0–M4 implementation is in the working tree. The product name is Our Turntable (ourturntable.com). Automated checks below were re-run locally on 18 Dec 2026 after the rename. Nothing has been pushed or deployed.

## Automated
- `pnpm lint`: pass
- `pnpm typecheck`: pass
- `pnpm test`: 26 unit tests pass
- `pnpm db:test`: 14 pgTAP checks pass
- `pnpm test:int`: 4 integration tests pass (household create/search/isolation, idempotent save, invite accept/replay)
- `pnpm build`: pass
- `pnpm test:e2e`: 9 Playwright tests pass on desktop Chromium, iPhone 14 WebKit, and 320px Chromium (landing overflow, sign-in overflow, signed-in add + song search)

## Manual
- Browser check: landing, sign-in, and household header show Our Turntable; 320px landing has no horizontal overflow. Earlier product check: sign-in, create household, manual add of Night Ferry, song search showing `Night Ferry • The Buoys • B2 • Drawer 3`, household invite link.
- Physical phone checklist: not run. See `docs/DEVICE_TESTING.md`.
- S6 100-record pilot: not run.
- Mailpit H1 sign-up/verify journey: not automated; local confirmation still uses Mailpit.

## Known issues
- pgTAP covers catalog grants and function security, not a full A/B/C user matrix. Isolation is also covered by integration tests.
- Playwright does not yet drive camera capture, barcode scanning, or a two-browser invite join.
- MusicBrainz and OpenAI live calls are not used in CI. Local defaults are fake adapters with paid calls off.
- `render.yaml` is present and has not been deployed.
