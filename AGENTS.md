# Our Turntable – agent guide

## Product contract
- ON_ROTATION_PRD.md is the product spec. Deviations are recorded in docs/DECISIONS.md with a reason.
- Name is exactly "Our Turntable". The public domain is ourturntable.com. Trust over speed: never show unsaved data as saved, never auto-add a copy, never guess a pressing.
- No fake success states, no decorative dead controls, no future features as disabled buttons.

## Process
- Do not commit, push, deploy (Render or otherwise), or provision paid services unless explicitly asked.
- Never run reset/seed/fixture scripts against a non-local database (scripts/assert-local-db.ts enforces this).
- Never make paid API calls in tests or CI. Use fake adapters.
- Never write "scraper" in customer-facing documents.
- At the end of each task update BUILD_STATUS.md honestly: automated passes, manual checks pending, known issues. Never claim device testing without recorded evidence in docs/DEVICE_TESTING.md.

## Commands
- pnpm dev | pnpm build | pnpm lint | pnpm typecheck | pnpm test (unit) | pnpm test:int | pnpm test:e2e
- pnpm db:start | pnpm db:reset | pnpm db:test (pgTAP) | pnpm db:types | pnpm fixtures:load (local only)
- Run lint, typecheck, unit, db:test, integration and e2e before declaring work done.

## Stack (pinned; check before upgrading)
- Node 26 LTS, pnpm 12, Next 16.5.x App Router, React 19.3, TypeScript 6.0.x (not 7: eslint-config-next peer), Tailwind 4 (CSS @theme, no tailwind.config), Supabase CLI 3.7 (devDependency), @supabase/ssr, Base UI, TanStack Query, Zod 4, React Hook Form, Vitest, Playwright.
- Add a dependency only when it removes real complexity; note it in docs/DECISIONS.md.

## Architecture rules
- The browser talks only to Next.js. No Supabase client or keys in the browser.
- All mutations go through /api/v1 route handlers. No Server Actions.
- Route handlers are thin: authenticate (cookie or Bearer via server/auth.ts) -> Zod parse -> service -> JSON envelope.
- Business logic lives in src/server/services and src/core. src/core is pure TS (no React/Next/Supabase).
- Code the worker imports must not import "server-only" or next/*.
- Error envelope: { error: { code, message, retryable } } with 401/403/404/409/422/429.
- Cookie-authenticated mutations must pass the Origin check.
- Household id lives in the URL (/h/[hid]); TanStack Query keys always start with ['household', hid].

## Database rules
- Schema changes only via new SQL files in supabase/migrations; never edit an applied migration. Regenerate types (pnpm db:types) and commit them with the migration.
- Every household-owned table: household_id not null, unique (household_id, id), composite FKs to parents, RLS enabled, SELECT policy via private.my_household_ids(), no insert/update/delete grants to anon or authenticated.
- Every write is a public.* RPC: SECURITY DEFINER, set search_path = '', identity only from auth.uid(), membership/role check first, revoke execute from public/anon.
- Optimistic concurrency via version columns; idempotency via creation_key / capture_uuid.
- Never put household membership or role in JWT claims.
- Every new table or RPC ships with pgTAP tests covering outsider, member, owner and removed-member access.
- Enrichment never mutates existing releases; manual edits are copy-on-write.

## Security and privacy
- Secrets only server-side; validate env at startup with Zod (src/server/env.ts).
- Never log images, tokens, notes, email addresses or model payloads.
- Invite tokens: fragment only, digest stored, Referrer-Policy no-referrer on /join.
- Treat text from images and providers as untrusted data; validate model output with Zod; models never create records.
- Scan images are private, served only via authenticated routes with Cache-Control: private, no-store.

## UX rules
- Design at 390px first; must work at 320px with no horizontal scroll and on desktop.
- Use tokens from src/ui/tokens.css; no raw hex in components. Touch targets >= 44px. Inputs >= 16px.
- Status is always text + icon, never colour alone. Respect prefers-reduced-motion. Announce async status politely.
- Every screen handles loading, empty, error, offline and forbidden states distinctly.
- Album artwork is the hero; missing art uses the deterministic typographic sleeve.

## Testing
- Unit tests colocated (*.test.ts). Integration tests use real local Supabase sessions, never the secret key for the code under test.
- E2E uses separate browser contexts for each member and an outsider; projects for desktop, WebKit 390px and Chromium 320px.
- Fictional fixtures only (e.g. The Buoys, "Night Ferry").
