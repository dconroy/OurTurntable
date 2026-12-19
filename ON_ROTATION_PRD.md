# Our Turntable
## Product requirements and implementation guide • v1.0 • Mobile web

**Product promise**  
Flip through a stack of records once. Everyone at home can see what you own, find a song and know which record to pull out.

**First customer**  
Dave and Sam share roughly 100 records. Either can add, correct or locate a copy from their own phone. Someone standing in a record shop can check what’s at home. Someone making dinner can pick a side to play without pulling ten jackets off the shelf.

**Decision rule**  
Prefer fewer interruptions while handling records. Preserve trust by separating captured, identified and saved states. A wrong pressing is worse than an unknown pressing. A user can always catalog a record by hand.

## 1. Release criteria

| Outcome | Pilot target | How to measure |
| --- | --- | --- |
| Fast setup | First manual record visible within 90 seconds after sign-in | Time a fresh household on a phone |
| Shared truth | Saved change visible to second active member within 5 seconds under normal connectivity | Two independent sessions, add/edit/remove |
| Rapid intake | Capture 100 sleeves in 10 minutes or less | First camera-ready frame through final capture with all images acknowledged by server. Report review and enrichment time separately |
| Useful recognition | At least 90 of 100 representative covers have correct album as first candidate | Compare against a human-labeled stack, count misses and failures |
| Trust | Zero silent duplicate additions and zero incorrect automatic additions in pilot | Audit every copy against stack. Automatic saving stays off until separate validation in section 5 |
| Retrieval | Find a known song and its physical copy in under 10 seconds | Have second member try five searches, including a compilation |
| Privacy | No cross-household reads, writes, images or live events | Automated database, API and storage tests |

These are targets. Do not advertise speed or accuracy before measuring. A capture backlog is visible to the user. Finishing a capture session does not imply a finished library.

## 2. Scope and priority

- M1 delivers a private shared library with manual entry, track search and real persistence.
- M2 adds real catalog lookup, barcode scanning and release-aware enrichment.
- M3 adds AI cover identification, uninterrupted batch capture and a persistent review queue. This completes the core pilot.
- M4 adds the optional hands-free mode, favorites, random selection and export. Only start after pilot feedback.
- Later possibilities include a shared wish list, gift reservations, public read-only shelves, Discogs import, natural language discovery, play history and audio recognition. Keep paid plans, native apps, valuation, social feeds, continuous cloud video and microphone access out of the pilot.

## 3. Experience and navigation

Use the exact name **Our Turntable** in page titles, invitations and the app header. The public domain is ourturntable.com. Use a typographic wordmark with an understated concentric groove motif. Make album artwork the primary visual element. Warm off-white background (#F8F5EF), ink (#1C1B19), deep rust (#963D23), subtle dividers. System sans UI, restrained serif display headings. Avoid generic analytics tiles, gradients and ornamental charts.

Design first at 390 CSS pixels, support 320 through desktop. Bottom navigation has Library, Add, Review (count) and Household. On desktop use a compact top bar. Respect safe areas and keyboard insets. Use at least 44px touch targets, visible focus, accessible names, reduced motion and text status in addition to color. Announce capture status politely. No horizontal page scrolling. Restore search, filters and scroll when returning from details.

### Entry and household
1. Show “Your records, together.” with Sign in and Create account. A valid invite opens a join screen, preserving the pending invitation across authentication.
2. After verified sign-in, a new user can create a named household or accept an invitation. Never silently create a second household for an invitee. Existing members resume the last authorized library. Allow switching when membership spans multiple libraries.
3. The owner creates a link for a particular email. Offer native share and Copy link. Show pending invites, expiration and revoke. No contact permission or transactional invite service required.
4. Invitee signs in with the matching verified email, sees the household name and taps Join. Handle wrong account, expired, revoked and already accepted links with recovery actions.
5. Owner manages members. Both roles can view, add, correct and archive records. Only owner can rename household, invite, revoke or remove members. Members can leave. Prevent the sole owner from leaving. No household deletion or ownership transfer in pilot. Removing a person leaves the records intact.
6. Empty state shows “Add your first record” and “Invite someone”. Never mix sample records into a real library.

### Library
- Header displays active household, distinct album count and physical copy count. Show a compact banner for unfinished scans. Default to recently added, newest first. Offer artist, title and original year sorts with deterministic ties and unknowns last.
- Sticky search with “Artist, album or song”. Two square covers per row on phones, more on wider screens. Below each, show title, artist and copy count when greater than one. Missing art uses a typographic sleeve. Optional list view for longer text.
- Match case- and accent-insensitive substrings in album title, credited artists, song titles and track artists. Rank exact matches first, then prefix then substring. Group by album. Display the matching song, side when known, and location when unambiguous. Search only active household copies. Debounce around 200ms and discard stale responses.
- Example with fictional fixtures: search “Harbor Lights” and see “Night Ferry • The Buoys • B2 • Drawer 3”. Tapping opens the relevant edition and highlights B2. An alternate edition without that song must not appear to contain it.
- No results offers Clear search and Add a record. If some tracklists are missing, say how many are incomplete. Distinguish offline and permission errors from no results.

### Album and copy detail
- Hero artwork, credited artist, title, original year and optional genre. Copy selector labels owner and location. Each copy can have a different release. Display release year separately from original year.
- Ordered tracklist grouped by disc and side only where supported. Show raw positions, track credits and known durations. Preserve unknown durations as null. Never infer side breaks by dividing the list in half. Label a representative tracklist “Reference tracklist • Your edition may differ”. Mark reference matches as tentative in search. Unknown tracklists show “Find tracklist” and manual editing.
- Copy fields include optional owner (shared by default), free-text location with recent suggestions, notes and acquisition date. Added by and owned by are separate. Household notes are visible to both members.
- Actions include Edit copy, Change match, Add another copy and Archive. Confirm archive by naming the specific copy. Offer Undo and a restore list. Never delete a shared catalog row. Editing a match changes this copy only, with a preview of any tracklist change. Preserve manual data until explicitly replaced.
- Manual add requires artist and title, accepts “Various Artists” and “Unknown artist” as explicit choices. Optional year, tracks, side positions, location and notes. User can save without external services. Warn on normalized artist/title collision even when provider IDs differ. Offer View existing, Add another copy or Cancel. Never merge solely by title.

## 4. Scanning workflow

### Add screen
Offer Scan covers, Scan barcode, Choose photos and Search or enter manually. Let user pick a default drawer and owner for the session. Camera access only after deliberate tap. Prefer rear camera, inline muted preview and no audio. Provide HTTPS for real phones. If permission fails, keep file upload, barcode typing and manual entry available. Stop camera tracks when hidden, navigating away or finishing. Reopen on explicit resume.

### Batch capture
1. Frame a sleeve in a square guide. Start with a big shutter and optional sound. One tap captures one frame. Immediately show a thumbnail and “Uploading”. Return to preview without waiting for recognition. Multi-photo selection uses the same pipeline.
2. Normalize orientation, resize to roughly 1280px longest edge, strip metadata and encode JPEG. Validate on server by decoding, limit input bytes and decoded pixels, reject invalid media. Support phone photo formats through conversion where possible. Give a clear retake or JPEG fallback on unsupported input.
3. Generate a client UUID per capture before upload. Retrying reuses the same UUID. Mark “Captured” only after private storage and durable job creation succeed. Bound parallel uploads to three. Show pending count and pause intake if ten local images are unsent. Warn before leaving with unsent images. Never promise offline preservation.
4. Process independently of the open tab. Show counters for uploading, processing, ready, needs help, saved and failed. Review can happen after the entire stack. A processing error never blocks the next record.
5. Finish stops camera and opens session summary. Reopening Review restores acknowledged items in capture order across devices. Show thumbnail, best match, alternative matches, evidence, duplicate warning and progress. Support Confirm, Change, Rescan back, Manual entry, Retry and Discard. Offer “Confirm selected” with explicit selection and a visible summary. Never bulk-confirm duplicate warnings or ambiguous matches.
6. After a successful save, show the copy in both libraries immediately with enrichment status. A failed metadata lookup leaves the copy usable. Never display a scan as a saved copy before the database commits.

### Barcode and shop mode
Decode UPC-A and EAN-13 locally with a maintained browser decoder and a manual fallback. Validate checksums, retain leading zeros and normalize equivalent UPC/EAN forms for lookup. Search owned records first, then catalog. Show “Already on your shelf” with locations and existing editions. Scanning a barcode alone never adds a copy. If multiple releases share a barcode ask the user to choose or save album only.

## 5. Identification and trust

Use still images and a server-side vision adapter for the pilot. No always-on video stream. The model extracts visible evidence and suggests artist/title. It cannot create records, execute actions or supply canonical tracks. Treat text on artwork as untrusted input. Require schema validation and allow an explicit unknown result.

Example internal result:
```json
{"artist":"The Buoys","title":"Night Ferry","visibleText":["Night Ferry"],"catalogNumber":null,"barcode":null,"uncertain":false}
```

- Query the catalog by verified barcode if available, otherwise artist/title. Rank vinyl candidates on normalized title, artist, barcode, catalog number and edition evidence. Retain source IDs and match reasons. Cap the visible shortlist at three and offer a new search. Conflicting evidence always goes to review.
- Exact album with many pressings can be saved with release unset. Show a reference tracklist only when clearly labeled. A cover alone never establishes an exact pressing. Back cover or label photos can narrow candidates. Choosing a particular edition requires confirmation.
- A barcode, title or cover hash is not a unique physical copy ID. Recent perceptual similarity can suppress repeated frames while the same sleeve is stationary. Provide “Capture again” for intentional duplicates.
- M4 hands-free capture is opt-in. Locally detect stable frames and meaningful cover changes, require a new cover or explicit reset before rearming, and provide pause and shutter controls. This automates capture only.
- Automatic library saves are a separate future experiment. Require independent labeled testing, at least 99% precision on 300 eligible held-out matches, explicit user opt-in, duplicate exclusion, audit history and undo. Model-reported confidence alone is insufficient.

## 6. Recommended architecture

For an empty repo use one Next.js App Router application with strict TypeScript, React, Tailwind, Supabase Auth, Postgres and private Storage. Use the same repository for a small Node worker running as a separate process from M2 onward. Prefer SQL migrations and generated database types. Use a maintained package manager and lockfile. Reuse compatible existing infrastructure. Do not introduce Python, Redis or a separate API service for this pilot.

- Use server-side authenticated routes or actions for writes. Supabase email/password with verified email and password reset. Use local Supabase and its test mailbox for development. Use the current supported SSR session pattern. Check verified identity server-side on every request. Never trust a role, email or user ID supplied in the body.
- Start with foreground revalidation every 3 seconds plus focus refresh and immediate invalidation after writes. Pause while hidden. Use per-household cache keys and clear on logout, switching or access loss. Realtime may replace polling after isolation tests. Never cache private responses publicly.
- Use a Postgres job table with transactional claims, expiring leases and bounded retries. Worker can reclaim abandoned jobs. Before committing results, check item state, version and household. Discarded or superseded results cannot resurrect a scan. A job can suggest matches but cannot add physical copies.
- Provide deterministic fake catalog and vision adapters for development and CI. Production must fail closed if an adapter is missing, with manual entry available. Disable fixture routes and test identities in production.
- Proposed deployment is HTTPS web app plus long-running worker on Render and managed Supabase. Document local and hosted configuration. No external deployment or paid resources during initial implementation.

### Metadata sources
Use MusicBrainz release groups for album identity, releases for edition data and release media for ordered tracks. Use Cover Art Archive when permitted and available. Keep catalog adapters replaceable. Prefer vinyl media, preserve multi-disc order and treat missing artwork as normal. Do not scrape retail pages. Check data licenses, image rights and provider terms before any public or commercial launch.

Coordinate MusicBrainz requests across the deployment at no more than one request per second, send a descriptive application User-Agent with contact information, cache by normalized query and ID, and use backoff with jitter for throttling and temporary failures. Prioritize interactive lookups over enrichment. Do not call a provider on every keystroke. A hundred records may require hundreds of requests. Capture must remain independent of this queue.

For vision use a configurable image-capable OpenAI model with structured output. Verify model support against current documentation when implementing. Keep API keys server-only. Limit attempts and set a configurable per-household daily budget. Explain external processing before first AI scan and offer non-AI methods.

References for implementation:
- https://musicbrainz.org/doc/MusicBrainz_API
- https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting
- https://musicbrainz.org/doc/Cover_Art_Archive/API
- https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://developers.openai.com/api/docs/guides/images-vision

## 7. Data model and invariants

Use UUID primary keys, UTC timestamps, foreign keys and explicit delete behavior. Add schema incrementally by milestone. Every household-owned child must have a matching parent household enforced in the database, e.g. composite foreign keys. Never rely exclusively on route filters.

| Relation | Essential fields and rules |
| --- | --- |
| households | id, name, created_by, created_at |
| memberships | household_id, user_id, role, display_name, joined_at. Unique pair. Exactly one owner created atomically with household |
| invitations | household_id, normalized_email, token_digest, expires_at, created_by, accepted_at, revoked_at. Unique digest |
| albums | household_id, artist_credit, title, original_year?, genre?, source?, release_group_id?, artwork_ref?. Unique external group within household when present |
| releases | household_id, album_id, provider_release_id?, label?, release_year?, barcode_text?, catalog_number?, format, source_url?, fetched_at?. Includes household manual editions |
| tracks | household_id, release_id, disc_number, ordinal, position_text?, side?, title, artist_credit?, duration_ms?. Unique release/disc/ordinal |
| copies | household_id, album_id, confirmed_release_id?, reference_release_id?, owner_member_id?, location?, notes?, acquired_on?, created_by, archived_at?, version, creation_key. Unique household/creation_key |
| scan_sessions | household_id, created_by, default_location?, default_owner?, started_at, finished_at? |
| scan_items | household_id, session_id, capture_uuid, sequence, state, image_key?, candidates_json?, failure_code?, saved_copy_id?, version. Unique household/capture_uuid |
| jobs | household_id, kind, target_id, target_version, state, attempts, available_at, lease_until?, lease_token?, last_error_code?. Unique job per kind/target/version |
| provider_cache | server-only public metadata keyed by provider, query and expiry. No household data, notes or scan images |

Keep album and release rows household-local for the pilot. Share only public provider metadata in the server cache. Confirmed and reference releases must belong to the copy’s album and are mutually exclusive. A manual tracklist creates a manual release. Never overwrite a member’s manual corrections during enrichment. Keep location and ownership on the physical copy. For removed owners clear only the owner association, with copy location and notes preserved.

Index membership lookups, active copies by household and album, normalized titles/artist fields, track search and available jobs. Derive counts from active copies. Do not count empty catalog shells left after archiving. Query track matches through the release actually associated with each active copy.

### Write contracts
Use these operations as logical contracts. Route names can follow repository conventions.

| Operation | Input | Required result |
| --- | --- | --- |
| createHousehold | name | Household and owner committed together |
| issueInvite | household, email | High-entropy single-use link, expires in 72 hours |
| acceptInvite | token and verified session | Lock invite, validate email/expiry/revocation, create membership once |
| searchLibrary | household, query, sort, cursor | Paginated album groups with matched tracks and copy summaries |
| addCopy | household, manual data or catalog selection, creation key, duplicate decision | Insert once, return copy or duplicate warning |
| editCopy / archive / restore | copy, expected version, changes | Increment version or report stale edit |
| startSession / capture | household, defaults, capture UUID, image | Durable item and queued work or recoverable error |
| reviewScan | item, expected version, decision, optional selection | Atomically create copy and mark saved, or update review state |
| retryScan / discardScan | item, expected version | Requeue once or cancel and request image cleanup |

For mutations return structured errors with code, safe message and retryability. Use 401 for unauthenticated, 403 for forbidden operations, 404 for inaccessible objects, 409 for stale versions or duplicate decisions, 422 for bad input and 429 for throttling. On a conflict show fresh values and allow deliberate retry. Serialize duplicate checks and insertion per household/album identity. Two saves of the same scan return the same copy. Two distinct scans of the same album require an explicit second-copy decision.

Server scan lifecycle: queued → processing → ready or needs_review or failed. Ready and needs_review can transition to saved after user confirmation. Failed can return to queued. Any unsaved item can be discarded. Saved and discarded are terminal. Retry temporary errors at most three times with backoff. Preserve a manual route after exhaustion. Treat browser uploading as a local state.

## 8. Safety, privacy and operations

- Enable row-level security on every exposed table. Authorize reads and writes by current membership, check both existing and proposed row values, and restrict role changes to safe owner operations. Prevent direct table edits from bypassing invitation, duplicate or membership checks. Keep jobs and cache inaccessible to browser roles. Test policies with real non-admin sessions.
- Store only invite token digests. Avoid tokens in request logs, analytics and referrers. Exchange a fragment token for a short-lived secure pending session before sign-in and clear it from the URL. Rate-limit invitations and redemption. Validate request origin on browser mutations.
- Keep original scans private. Serve thumbnails through authenticated access with short-lived links. Delete images on confirmation or discard, expire remaining originals and thumbnails after seven days, and explain this in Review. Preserve text candidates after expiry and request a new photo if needed. Sweep orphaned uploads. Document third-party processing separately. Do not use a private scan as permanent public artwork.
- Exclude images, tokens, notes, email addresses and model payloads from logs. Track only necessary operational events such as capture acknowledged, candidate returned, match corrected, copy saved and job failed. Record latency, queue age, estimated provider cost and correction rate. No third-party analytics needed.
- Validate secrets on server startup per enabled feature. Document local setup, migration order, backup and restore, worker restart, image purge and how to disable paid calls. Keep real credentials out of source control.

## 9. Acceptance suite

Use unit tests for matching and normalization, integration tests against local Postgres with RLS enabled, and Playwright with isolated browser contexts. Camera tests use deterministic input plus an actual device checklist. Never use paid calls in CI.

| ID | Milestone | Given / action / expected result |
| --- | --- | --- |
| H1 | M1 | A creates a household, invites B, B signs up and joins. Both see the same ID and no extra household is created |
| H2 | M1 | Wrong account, expired, revoked and replayed invites cannot grant access. Simultaneous acceptance creates one membership |
| H3 | M1 | C guesses IDs and calls API and database directly. No reads or writes succeed. Removed B loses access on next request and active UI clears on refresh |
| L1 | M1 | A adds a manual album with two sides and Drawer 3. B sees it within five seconds and finds it using a mixed-case song fragment |
| L2 | M1 | A retries the same save. One copy exists. B deliberately adds a second copy in Drawer 1. Counts show one album and two copies |
| L3 | M1 | A and B edit the same version. Second edit shows conflict. Archive one copy and restore it. Other copy stays unchanged |
| L4 | M1 | Two editions differ by a bonus track. Search returns only the correct copy. Unknown sides remain unknown. Reference-only results are labeled |
| L5 | M1 | Empty library, no results, long names, accented names, missing art and network failure render distinct usable states at 320px and 390px |
| B1 | M2 | Equivalent UPC/EAN codes resolve consistently. Invalid checksums never trigger lookup. Multiple editions require selection |
| B2 | M2 | Provider throttles or lacks art/tracks. Manual entry still saves. Worker respects global rate and recovers after restart |
| S1 | M3 | Deny camera permission. Upload and manual routes work. Backgrounding or finishing stops camera |
| S2 | M3 | Upload 20 photos with slow recognition and intermittent failure. Out-of-order results retain capture order, retries create no extra items |
| S3 | M3 | Close tab after acknowledgment. Reopen on second phone and review. Concurrent confirm creates exactly one copy |
| S4 | M3 | Blank sleeve, misleading text, malformed AI response and conflicting barcode produce review or manual fallback, never an automatic save |
| S5 | M3 | Discard during processing. Late worker result cannot restore item. Other household cannot view image. Expired image requires retake |
| S6 | M3 | Run 100-record pilot and report intake, review, enrichment, accuracy, costs and errors separately |
| F1 | M4 | Static cover held for ten seconds captures once. Moving to another cover rearms. An explicit second-copy control still works |

### Physical phone pilot
On current iPhone Safari and Android Chrome over HTTPS test portrait, rotation, camera permission denial, switching apps, poor light, glare, photo upload, slow Wi-Fi and resuming a session. Include a gatefold, multi-LP set, compilation, two pressings, duplicate copies, worn jacket, barcode-free vintage release and artwork with no text. Compare results to a human inventory. Browser emulation alone cannot pass this gate.

## 10. Build sequence and definition of done

1. **M1, usable shared shelf.** Auth, invite, RLS, two-device sync, manual albums and tracks, search, edition-aware details, duplicate decisions, edit/archive/restore and responsive states. Add opens manual form directly. Hide Review until M3. Pass H1–L5.
2. **M2, catalog assistance.** Provider adapter, worker, cached metadata, catalog search, barcode scan and typed fallback. Pass B1–B2 and regression suite.
3. **M3, rapid intake.** Private capture, vision adapter, persistent queue, confirmation, error recovery, expiry and pilot metrics. Pass S1–S6 with physical device evidence before calling pilot validated.
4. **M4, optional polish.** Hands-free capture, personal favorites, random pick from active albums and CSV export with one row per physical copy. Escape spreadsheet formulas. Test privacy, duplicate weighting and empty library.

At each milestone deliver runnable code, migrations, deterministic fixtures, tests, exact setup commands, example environment file and an honest status report. Separate automated passes from manual checks still pending. Keep a record of decisions and unresolved issues in the repository. No fake success states, decorative dead controls or claims of device testing without evidence.
