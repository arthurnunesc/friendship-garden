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
- Messages contain no friend names, notes, or birthdays, as today.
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
- **Owner decision, 2026-12-21: months are calendar months.** The next due
  date counts from the last contact, or from when the friend was added. It
  falls on the same day of the month. If that day does not exist, it falls on
  the last day of the month: 3 December → 3 January; 31 January → 28 or 29
  February → 31 March. Days and weeks stay fixed counts (a week is 7 days).
- Store the unit with the friend, for example `cadence: { every, unit }`,
  and keep `cadenceDays` as an approximate value for older data. This changes
  the sync record, so:
  - put one due-date function in `packages/garden-sync`, and use it for the
    garden states, sorting, email reminders, and later native notifications;
  - accept old records without the new field; update the API before clients;
  - make sure no client drops the field when it merges or rewrites a record
    (records are rebuilt canonically today). Check an old web tab after the
    deploy. The native app is not released, so no installed client is at risk;
  - backups export and import the new field, and old backups still import.
- Use calendar dates in the user's time zone, so daylight-saving changes do
  not move a due date.
- Show the cadence in words that match what the user chose.

### 3. Sync

- Automatic sync: after the one-time choice, sync after each change (with a
  short delay), on focus, and on reconnect. Keep the offline queue.
- Synced settings: email and push preferences already live on the account.
  Custom cadence syncs with the friend record. Keep device-only settings
  (tour state, local notification time) on the device, and say so in the UI.
- Status: show "up to date", "waiting to sync", or "offline", with the last
  sync time. Use plain words for conflicts and the retry action.

### 4. Email reminders to real addresses

The job and duplicate protection are already live, but they send nothing:
the sender accepts only provider test addresses in preview contexts.

- Add a production sender behind an explicit switch, off by default.
- Add a one-click unsubscribe link and the `List-Unsubscribe` headers. Keep
  the suppression list. Configure the signed provider webhook in production.
- Email reminders use the synced account garden. Tell users that reminders
  need sync, and show this in the settings.
- Test on a disposable database with the provider test inbox first. Then the
  owner turns on delivery and checks their own inbox.

### 5. Web Push

- Add a service worker, a per-device push subscription, and a sender with
  VAPID keys. Store subscriptions on the account, one row for each device.
- Remove a subscription when the browser reports it expired, at sign-out, and
  when the user turns push off. Send at most one notice a day, like email.
- On iPhone, push works only after "Add to Home Screen". Explain this in the
  settings instead of failing silently.

## Open work found during planning

- **Production migrations after the first release.** The owner bootstrap only
  sets up an empty database. Phases 4 and 5 need new tables (for example, push
  subscriptions). Before then, add a guarded production migration command:
  pinned target, ordered ledger, checksums, one transaction, owner-run only.
  Rehearse it on a disposable database.
- The native app still points at the preview server. Change this in the
  native release, not in this bundle.

## After this bundle

Port the bundle to the native app, point it at production, and make signed
test builds for the owner's phones. The owner's phone checks then close the
remaining acceptance list in `plans/account-sync-foundation.md`.
