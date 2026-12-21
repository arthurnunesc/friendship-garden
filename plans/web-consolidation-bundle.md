# Web consolidation bundle

**Status: planned, 2026-12-21.** Not started.

## Goal

Finish the web app before the native port. Release five related changes
together, then move the same behavior to the native app:

1. A homepage that new users understand.
2. Custom contact cadence.
3. Automatic sync, synced settings, and a clearer sync status.
4. Email reminders sent to real addresses.
5. Optional Web Push notifications.

The native app is the main product. This bundle comes first because the web
app is ahead, and stable rules are cheaper to port than changing ones.

## Rules for the whole bundle

- Put shared rules in `packages/garden-sync`: cadence math, due dates,
  reminder eligibility, and settings validation. The web app, the API, and
  later the native app import them. Screens stay per platform.
- Keep the product invariants in `plans/account-sync-foundation.md`. The local
  garden works without an account. Signing in never uploads it. A missing
  record is not a deletion.
- Automatic sync does not replace consent. The user still chooses once per
  account on each device. After that choice, sync runs without "sync now".
- Reminders stay opt-in for each channel. Turning on one channel never turns
  on another. Native local notifications stay the main phone channel.
- Server messages (email and Web Push) contain no friend names, notes, or
  birthdays, as today. Native local notifications stay on the device and may
  show a friend's name.
- Before Phase 4 or Phase 5 goes live, update the privacy notice at
  `/privacy/` and get owner approval for the new text.
- Each phase ends with tests on web, API, and mobile, and a review. Hosted
  steps use disposable databases. Production steps need owner approval.

## Owner decisions — 2026-12-21

- Custom cadence: keep the presets and add "every N days, weeks, or months".
- Web notifications: real email reminders, plus optional Web Push.
- Sync: automatic sync, synced settings, and clearer status.
- Homepage: clearer empty state, a short first-run tour, and an example garden.

## Phases

### 1. Homepage and first run

- Rewrite the empty state. Explain a plant, watering, the states, and badges
  in a few short lines.
- Add a first-run tour of three or four steps. It can be closed at any step
  and replayed from the footer. Keep its "seen" state on the device.
- Add an optional example garden. It is a separate local garden with clear
  labels. It is never synced, imported, or exported, and one action removes
  it. Test that the merge and import paths cannot read it.

### 2. Custom cadence

- Add "custom" to the cadence choices: a positive number and a unit (days,
  weeks, or months), with sensible limits.
- **Owner decision, 2026-12-21: months are calendar months.** A due date
  falls on the same day of the month. If that day does not exist, it falls on
  the last day of the month. Examples: 3 December + 1 month = 3 January;
  31 January + 1 month = 28 or 29 February; 31 January + 2 months = 31 March.
  Days and weeks stay fixed counts (a week is 7 days).
- **Owner decision, 2026-12-21: a monthly friend keeps a fixed day of the
  month.** The next due date is the first such day that is at least one
  cadence (N months) after the last contact. Every month on the 31st:
  contact on 28 February → due 31 March; contact on 5 March → due 30 April.
  Every 2 months on the 31st: contact on 5 March → due 31 May.
- The fixed day is stored with the friend. It comes from the "last talked"
  date of a new friend, or from the last contact (today, if none) when an
  existing friend changes to a monthly cadence.
- Existing friends keep their day counts. The old presets "every month" and
  "every 2 months" were 30 and 60 days; they change to calendar months only
  when the user picks a cadence again.
- **Owner decision, 2026-12-21: ask when you last talked.** The add-friend
  form gets a "last talked" date, today by default, that the user can move to
  an earlier day. It always has a value. It is saved as a first conversation
  on that date, so sync and the plant state follow the existing rules. A new
  friend is then due one cadence after that date.
- Define the plant states for every unit in one shared function. Today
  "getting thirsty" starts at the due date and "needs water" at 1.5 times the
  cadence. For months, use the due date plus half of that period, in days.
- Store the cadence with the friend, for example
  `cadence: { every, unit, dayOfMonth? }` (`dayOfMonth` 1–31, months only),
  and keep `cadenceDays` as an approximate value for older data. This changes
  the sync record, so:
  - put one due-date function in `packages/garden-sync`, and use it for the
    garden states, sorting, email reminders, and later native notifications;
  - accept old records without the new field;
  - Netlify deploys the web app and the API together, and old parsers rebuild
    records without unknown fields. An open tab from before the deploy could
    strip the field, cause a version conflict, and on "retry" overwrite it.
    Keep the snapshot at version 1, so the database constraint and the API
    body check do not change. Release in two deploys:
    1. Every parser keeps the field. Clients send a format header with each
       sync request and ask the user to reload when the API answers with a
       dedicated "update required" error. Custom cadence stays hidden.
    2. Turn on the custom cadence screens, and make `/api/garden` reject
       requests without the format header. A tab from before deploy 1 then
       fails like an offline sync and keeps its edits on the device, instead
       of stripping the field. Reloading fixes it.
    The native app is not released, so no installed app is at risk;
  - backups export and import the new field, and old backups still import.
- Use calendar dates in the user's time zone, so daylight-saving changes do
  not move a due date.
- Show the cadence in words that match what the user chose.

### 3. Sync

Today the web app already syncs after each change, on focus, and on
reconnect. This phase changes what is still missing:

- Group fast edits into one sync with a short delay.
- Add a "turn sync off on this device" control. It returns to the local
  garden and clears the saved sync choice for that account on this device.
- Keep the user's sync choice after sign-out and sign-in on the same device,
  unless they turn sync off. Today sign-out is the only way to turn sync off.
  Signing in again only reopens the saved account garden. It never imports
  the local garden.
- Make "sync now" a small secondary action.
- Synced settings: email reminder preferences already live on the account.
  Custom cadence syncs with the friend record. Web Push subscriptions are per
  device (Phase 5). Device-only settings on the web: the tour state. On
  native: the local notification time. Say which settings sync in the UI.
- Status: show "up to date", "waiting to sync", or "offline" (today offline
  shows "saved on this device"), with the last sync time. Use plain words for
  conflicts and the retry action.

### 4. Email reminders to real addresses

The scheduled job and duplicate protection are deployed, but they send
nothing. Today the job, the sender, and the bounce webhook handle only one
provider test address, in preview contexts. Real delivery needs:

- A job that processes all opted-in accounts in small batches within the
  scheduled-function time limit. One failed account must not stop the others.
- A send window in each user's local time (for example 09:00–10:00), not
  midnight. Phase 5 uses the same window.
- A production sender address and key, behind an explicit switch that is off
  by default.
- A bounce and complaint webhook for all recipients, not only the test
  address, with its own message tag. Configure it in production.
- One-click unsubscribe: `List-Unsubscribe` and `List-Unsubscribe-Post`
  headers, a signed token, a `POST` endpoint that unsubscribes, and a `GET`
  page that only asks to confirm, so link scanners cannot unsubscribe users.
- New settings text: replace "email delivery is not active yet" on web and
  native.
- Email reminders use the synced account garden. Tell users that reminders
  need sync, and show this in the settings.
- Test on a disposable database with the provider test inbox first. Then the
  owner turns on delivery and checks their own inbox.

### 5. Web Push

- Add a web app manifest (`display: "standalone"`, icons) and a service
  worker. iPhone needs both for push after "Add to Home Screen".
- Add a per-device push subscription and a sender with VAPID keys. Store
  subscriptions on the account, one row for each device.
- Push is separate from email: it needs its own time zone and daily delivery
  record, because a push-only user has no email preference row.
- Tell users that push reminders use the synced account garden.
- Remove a subscription when the push service answers 404 or 410 (the
  browser does not tell the server when permission is removed or the Home
  Screen app is deleted), when the user turns push off, and at sign-out
  before the session ends. Send at most one notice a day, like email.
- On iPhone, push works only after "Add to Home Screen". Explain this in the
  settings instead of failing silently.

## Open work found during planning

- **Production migrations after the first release.** The owner bootstrap only
  sets up an empty database. Phases 4 and 5 need new tables (for example, push
  subscriptions). Before then, add a guarded production migration command:
  pinned target, ordered ledger, checksums, one transaction, owner-run only.
  In the same transaction, grant the app role read and write access to each
  new table only, and verify it still cannot read the migration ledger.
  Update the table list in the release bootstrap and its PostgreSQL test with
  each new table. Rehearse on a disposable database.
- The native app still points at the preview server. Change this in the
  native release, not in this bundle.

## After this bundle

Port the bundle to the native app and make signed test builds. Run the
owner's phone acceptance pass on the preview first, as
`plans/account-sync-foundation.md` requires. Then point the app at production
for release, and repeat a short sign-in and sync check there.
