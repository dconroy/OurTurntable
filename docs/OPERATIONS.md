# Operations

## Local
- `pnpm db:start` / `pnpm db:reset` / `pnpm db:stop`
- Mailpit: http://127.0.0.1:54324
- Worker: `pnpm worker`

## Disable paid calls
Set `PAID_CALLS_ENABLED=false` and `VISION_ADAPTER=fake` or `disabled`.

## Image purge
The worker deletes scan images after confirmation, discard, or seven days.

## Backups
Hosted Supabase Pro daily backups are recommended once real data exists. Storage objects are not included in database backups.

## Migrations
Apply with the Supabase CLI against the intended project. Never reset a non-local database.
