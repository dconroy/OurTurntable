# Operations

## Local
- `pnpm db:start` / `pnpm db:reset` / `pnpm db:stop`
- Mailpit: http://127.0.0.1:54324
- Worker: `pnpm worker`

## Vercel and Neon
1. Create a Neon project and copy the pooled connection string into Vercel as `DATABASE_URL`.
2. Apply `db/migrations` with `DATABASE_URL` set to the direct Neon connection, from a machine you control. Do not run `pnpm db:reset` against Neon.
3. Import the GitHub repository in Vercel. Production deploys come from `main`. Other branches get preview deployments.
4. Create a private Vercel Blob store and set `STORAGE_DRIVER=blob`. Vercel injects `BLOB_READ_WRITE_TOKEN`.
5. Set `APP_ENV=production`, `APP_URL`, `ALLOWED_ORIGINS`, `CRON_SECRET`, SMTP, and catalog/vision variables.
6. Point ourturntable.com at the Vercel project when you are ready.

Vercel Hobby cron runs once a day. Capture and enrichment still start jobs with `after()` on the request. Minute-level cron needs a Pro plan. `vercel.json` currently asks for every minute.

## Disable paid calls
Set `PAID_CALLS_ENABLED=false` and `VISION_ADAPTER=fake` or `disabled`.

## Image purge
The worker deletes scan images after confirmation, discard, or seven days.

## Backups
Neon point-in-time restore is the database backup. Blob objects are not included.

## Migrations
Apply new SQL files in `db/migrations` in filename order. Never reset a non-local database.
