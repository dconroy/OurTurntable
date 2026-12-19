# Our Turntable • Cursor Agent kickoff

Place this file and ON_ROTATION_PRD.md at the repository root. Open the folder in Cursor, switch to Agent, and paste the block below.

```text
Build Our Turntable, a mobile-first shared vinyl library. Read @ON_ROTATION_PRD.md in full and follow the repository's AGENTS.md if present. Treat the PRD as the product contract. Implement milestone M1 now, through working code and tests. Do not stop after a plan or mockup.

First inspect git status, files, lockfiles and available runtimes. Preserve existing work. Summarize the implementation plan in five bullets or fewer and proceed. If empty, scaffold a strict TypeScript Next.js App Router project in this folder without overwriting these Markdown files. Prefer pnpm for a new repo. Use Tailwind and local Supabase for verified email/password auth, Postgres and RLS. Use compatible stable packages and commit a lockfile to the working tree. Do not create a remote, push, deploy, provision paid services or require an AI key.

Implement the smallest complete vertical slice first: an authenticated owner creates a household, invites a second account by copyable link, adds a manual album with tracks and a drawer location, and the second account searches for a track and sees the right copy. Use real persisted data throughout. Then complete every M1 requirement including permissions, duplicate handling, alternate editions, edit conflicts, archive/restore, responsive UI and error states. M1 must work with no metadata provider, camera or external AI. Do not show future features as inactive buttons.

Create repeatable SQL migrations, authorization tests using actual user sessions, opt-in fictional local fixtures, an .env.example without secrets, a README and a short BUILD_STATUS.md. Include precise setup and reset instructions for a fresh local database, local email verification, and two-browser testing. Never reset a non-local database. Use separate browser contexts for two members and an unrelated user. Test H1 through L5 from the PRD. Include a mobile browser test at 390px and confirm no horizontal overflow at 320px.

Run the available lint, typecheck, unit, database integration, browser tests and production build. Fix failures and rerun. If Docker, a browser or a credential is missing, continue independent work, document exactly what could not run and provide commands for completing those checks. Do not weaken auth, substitute localStorage for the database or mark unrun tests as passed.

Finish with how to launch the app, what I should see on my phone, test results by ID, changed files and remaining blockers. Stop at M1 so I can try it with a second household member.
```

## After trying M1

In two browser profiles create separate users, join by invitation, add a record with a B-side track, find that track from the other account, and try adding the same copy again. When satisfied, paste the next prompt. Use each prompt in sequence.

### M2
```text
Read @ON_ROTATION_PRD.md and @BUILD_STATUS.md. Check M1 regressions and implement M2 end to end. Add the catalog provider and deterministic fake, global rate limiting, worker recovery, release-aware track enrichment, browser barcode decoding and typed fallback. Verify current provider docs and attribution terms. Keep manual entry fully available. Test B1–B2 plus H1–L5. Update setup and status, run all checks, and stop before AI scanning.
```

### M3
```text
Read @ON_ROTATION_PRD.md and @BUILD_STATUS.md. Implement M3. Start with a deterministic fake vision adapter and real durable upload/review flow. Then add configurable server-side OpenAI image recognition with validated output and spend controls. Do not enable paid calls by default. Prove retry safety, privacy, cleanup and stale-job handling. Run S1–S5 and regressions. Prepare a 100-record pilot scorecard and phone test instructions for S6. Distinguish simulated results from actual device results. Do not claim the pilot passed without measurements. Update README and BUILD_STATUS.md.
```
