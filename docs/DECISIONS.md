# Decisions

## Record-shop visual identity
The owner requested a more distinctive music-first interface. Neutral black and white surfaces, a lime record label, tight sans-serif headlines and overlapping covers replace the PRD’s warm rust and serif direction. Household previews use up to three active album covers, never private scans.

## Hosted stack is Vercel and Neon
The app no longer uses Supabase. Vercel hosts the Next.js app. Neon hosts Postgres. Accounts, sessions, and email tokens live in the application database. Private scan images use local files in development and a private Vercel Blob store in production. Background jobs run after the request and through a secret-protected cron route. This replaces the PRD's Supabase Auth, Storage, hosted Postgres, and Render worker recommendation because the operator wants Vercel and Neon.

## Product name is Our Turntable
The project was renamed from On Rotation to Our Turntable. Customer-facing titles, invitations, email and the wordmark use "Our Turntable". The public domain is ourturntable.com. Spec filenames such as `ON_ROTATION_PRD.md` stay as they are so existing references keep working.

## Reference tracklist lives on the album
Each copy shows its confirmed release if set, otherwise the album reference release. This avoids duplicated per-copy reference state.

## Duplicate warning includes "Add as a different album"
Separate albums can share artist and title. The warning offers View existing, Add another copy, Add as a different album, or Cancel.

## Pending invites for the verified email
If the invite cookie is lost, a signed-in user can see pending invites addressed to their verified email.

## cacheComponents disabled
Nonce-based CSP is incompatible with Partial Prerendering. Security wins.

## Dynamic rendering for nonce CSP
Pages are rendered dynamically so Next.js can stamp the request nonce onto scripts. Static prerendered HTML shipped scripts without a nonce, and `strict-dynamic` then blocked them.

## Invite cookie name
`__Host-` cookies require HTTPS. Local development uses `or-invite` on HTTP.

## Dark mode tokens
Tokens exist; the UI follows the system scheme from M4 via `data-theme="system"`.

## Hands-free capture timing
F1 asks for a static cover held for ten seconds to capture once. The capture screen uses a 10 second stability window. Unit tests keep the detector's shorter default so they stay fast.

## Self-hosted barcode WASM
The barcode ponyfill loads `/zxing_reader.wasm` from this app so the nonce CSP does not need a CDN.

## Archive
Archive asks for confirmation naming the copy, as the PRD specifies.

## Commercial horizon
The pilot is non-commercial. MusicBrainz, Discogs and artwork licences must be reviewed before any paid plan.
