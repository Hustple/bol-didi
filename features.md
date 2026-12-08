# Feature plan

Every feature in `pitch/product-plan.md`, specified for building: what she experiences, what changes in the code, how it's tested, the effort, and what it depends on. Engineering companion to `decision.md` and `flow.md`; update the **Status** column as work lands.

**Key constraint:** today everything lives in the browser (`localStorage`, key `boldidi.v2`); there is no backend. Features marked **Local** work on her phone alone. Features marked **Backend** need the server foundation (F0.5) first.

Effort is rough, for one developer who knows this codebase: S ≤ ½ day, M 1–2 days, L 3–5 days, XL 1–2 weeks.

## Summary

| # | Feature | Phase | Runs | Effort | Status |
|---|---|---|---|---|---|
| F0.1 | Data model v3 and migration | Finale | Local | S | Done (finale) |
| F0.2 | Command layer for non-visit sentences | Finale | Local | M | Done (finale) |
| F0.3 | New lexicon concepts in 10 languages | Finale | Local | M | Partly done: `went`, `quiet` |
| F0.4 | Settings store | Finale | Local | S | Done (finale) |
| F0.5 | Backend, sign-in and offline sync | Pilot | Backend | XL | To do |
| F1 | Trend versus last visit | Finale | Local | S | Done (finale) |
| F2 | Close a referral by voice | Finale | Local | M | Done (finale) |
| F3 | Quiet mode | Finale | Local | S | Done (finale) |
| F4 | "Which Sunita?" | Finale | Local | M | Done (finale) |
| F5 | Big tap buttons after two failures | Finale | Local | S | Done (finale) |
| F6 | Correct a saved visit by voice | Finale (stretch) | Local | M | To do |
| F7 | Accuracy meter ("Didi understood you 93%") | Finale (stretch) | Local | S | To do |
| F8 | Incentive meter, claim sheet, "Was I paid?" | Pilot | Local, then Backend | L | To do |
| F9 | Meeting-ready check | Pilot | Local | S | To do |
| F10 | Evening summary to share | Pilot | Local | S | To do |
| F11 | "Add to my list" by voice | Pilot | Local | M | To do |
| F12 | "Log it later" notes | Pilot | Local | M | To do |
| F13 | Urgent backup to the ANM | Pilot | Local (v1), Backend (v2) | M | To do |
| F14 | Morning briefing at her chosen time | Pilot | Backend | M | To do |
| F15 | Voice Seva: paid, consented practice clips | Pilot | Backend | XL | To do |
| F16 | District dashboard for ANM and officials | Pilot | Backend | L | To do |
| F17 | PIN lock with encrypted records | Pilot | Local | M | To do |
| F18 | Monthly recognition message | Pilot | Local | S | To do |
| F19 | Due date from the last period | Scale | Local | M | To do |
| F20 | "Tell the family" and counselling audio | Scale | Local | M (+ content) | Blocked: official content source |
| F21 | WhatsApp channel | Scale | Backend | XL | To do |
| F22 | Newborn and immunisation visits | Scale (finale-build candidate) | Local | XL | To do |
| F23 | Works in airplane mode | Finale | Local | M | Done (finale) |
| F24 | "Didi learns your words" | Finale | Local | M | Done (finale) |
| F25 | The woman's check-in between visits | Pilot (demo built) | Local demo; IVR backend for pilot | L | Demo done; IVR to do |
| F26 | Register page for the ANM (print / WhatsApp) | Finale | Local | S | Done (finale) |
| F27 | "How are you, Didi?" weekly check | Pilot (built) | Local | S | Done |
| — | Real-visit audio for training | Not planned | — | — | Only with dual consent and legal review |

The morning briefing (D22) is already built. **Built 2026-12-09 (D24):** F0.1, F0.2, F0.4 (quiet only), F1–F5, plus the `went` and `quiet` lexicon concepts. Notes on what changed from the spec are in D24.

---

## Foundations

### F0.1 Data model v3 and migration
- **Change** in `lib/types.ts`:
  - `Patient.husband?: string` and `husbandEn?: string` (for F4).
  - `Patient.lmp?: string` and `edd?: string` (for F19).
  - `Visit.referralClosed?: { date: string; how: "voice" | "tap" }` (for F2).
  - `Visit.corrections?: { field: FieldKey; from: unknown; to: unknown; at: number }[]` (for F6, F7).
  - New `Note { id; patientId?; text; createdAt; status: "open" | "done" }` (for F11, F12).
  - New `Claim { month: string; head: string; status: "claimed" | "paid"; at: number }` (for F8).
- **Storage:** `lib/data/store.ts` moves to key `boldidi.v3`. `loadDb` reads v3, else converts v2 (new fields empty), so saved demo data survives.
- **Tests:** v2 data loads into v3 unchanged; the seed still produces 5 women and 3 visits.

### F0.2 Command layer
- **Why:** more sentences now mean "do something" rather than "record a visit": the briefing, closing a referral, adding a woman, correcting, notes. `fromRest` is getting crowded.
- **Change:** new `lib/flow/commands.ts` with an ordered list of `{ matches(heard, ctx): boolean; run(heard, ctx): Outcome }`. `fromRest` asks it first; a sentence that carries visit fields still starts a visit, as the briefing check does today (`dayOnly`).
- **Move:** the briefing and the question answering into it. Behaviour is unchanged, and the existing tests prove it.
- **Tests:** each command has a positive case and a "this is a visit, not a command" case.

### F0.3 Lexicon concepts
- New concepts in `CANON` (`lib/extract/lexicon/index.ts`) and all 9 lexicons:
  - `went` (gayi, gaye, went)
  - `facility` (PHC, aspatal, hospital)
  - `change` (karo, badlo, change)
  - `newPregnancy` (nayi, pregnant)
  - `period` (mahwari, period, MC)
  - `husband` (pati, patni, wife)
  - `night` (raat)
  - `quiet` (chup, quiet)
- **Every non-Hindi/English word goes on the native-speaker review list** (context.md, Next).
- **Tests:** `languages.test.ts` gets one sample sentence per new command per language.

### F0.4 Settings store
- `lib/data/settings.ts`, in `localStorage` under `boldidi.settings`:
  - `quiet` (F3)
  - `anmPhone` (F13)
  - `meetingDay` (F9)
  - `briefingTime` (F14)
  - `state`: which incentive rates apply (F8)
  - `voiceSeva`: consent record (F15)
- A small settings sheet beside the language sheet (`components/LanguageSheet.tsx` is the model).

### F0.5 Backend, sign-in and offline sync (pilot prerequisite)
- **Why:** the ANM view, the dashboard, Voice Seva uploads and payouts, push briefings, and keeping records when a phone breaks all need a server.
- **Build:**
  - Postgres in an India region (data stays in India), behind Next.js API routes.
  - Sign-in by phone number and one-time code.
  - Every row scoped to one ASHA; ANM and district roles read aggregates for their area only.
  - Encrypted at rest.
- **Offline first:** writes go to a local queue (IndexedDB) and sync when the network returns; the server keeps the latest version per record, and conflicts keep both and ask her.
- **Contract:** state-owned data, processor terms (DPDP), deletion on request. Lawyer review before the pilot.
- **Tests:** sync after offline edits; one ASHA can never read another's records.

---

## Finale features (before 13 Dec, all local)

### F1 Trend versus last visit
- **Her moment:** *"Was her BP this high last time?"*
- **Behaviour:** when a saved visit's BP differs from the woman's previous recorded BP by 10 or more systolic or 5 or more diastolic, she hears *"BP 150 over 95, up from 142 over 92 on 26 November."* A smaller change says nothing. The visit card shows "was 142/92".
- **Build:**
  - `finalize()` in `lib/flow/machine.ts` finds the patient's latest earlier visit with a BP in `ctx.visits`.
  - New line `trend()` in `lib/flow/speech.ts`.
  - New pack keys `bpUp(prev, date)` and `bpDown(prev, date)` in all 10 packs.
  - `components/VisitCard.tsx` shows the previous value.
- **Rule:** the trend is information only; the alerts still come from `lib/rules/alerts.ts`. No new clinical thresholds.
- **Tests:** Pooja (seeded 142/92) recorded at 150/95 → "up from 142/92"; at 144/92 → nothing; a woman with no previous visit → nothing.

### F2 Close a referral by voice
- **Her moment:** *"I checked, Pooja did go."*
- **Behaviour:**
  - *"Pooja PHC gayi thi"* → *"Noted. Pooja Yadav went to the PHC."* The morning briefing stops naming her.
  - Unknown name → *"Whose referral?"*
  - No open referral → *"Pooja Yadav has no open referral."*
- **Build:**
  - A command in F0.2: name match plus `went` (plus optional `facility`), no visit fields.
  - Sets `referralClosed` on her latest referred visit.
  - `briefing()` in `lib/data/registers.ts` skips closed referrals.
  - The due list shows "Referred ✓".
  - `monthlyReport()` gains `referralsClosed`, shown as "Referrals followed up: 1 of 2".
- **Tests:** close then brief (she's gone from the list); close twice; close for a woman never referred; all 10 languages.

### F3 Quiet mode
- **Her moment:** the mother-in-law is listening.
- **Behaviour:**
  - A toggle in the header, or saying *"chup"* when idle.
  - In quiet mode, read-backs, questions and alerts appear on screen with a vibration (`navigator.vibrate`), not speech. The short audio cues stay so she knows when to talk.
  - Alerts show in large red text and stay until tapped.
- **Build:**
  - `settings.quiet`; the speak path in `components/App.tsx` skips `speakAll` (`lib/voice/tts.ts`) and vibrates instead.
  - Pack UI keys `quietOn`, `quietOff` and `quietHint` in 10 languages.
- **Tests:** a unit test that the speak path is skipped when quiet; a manual check on a phone.

### F4 "Which Sunita?"
- **Her moment:** four women called Sunita in the village.
- **Behaviour:**
  - When two or more women match a spoken name about equally, a new state asks *"Which Sunita: Ramesh's wife in Tola 3, or Tola 1?"* (husband's name when known, else the tola).
  - She answers with the tola, the husband's name, or "pehli" or "doosri".
  - The visit continues as normal.
- **Build:**
  - `matchPatient` in `lib/extract/rules.ts` returns all candidates within a confidence margin.
  - New phase `choosing` in `lib/flow/machine.ts`, with the candidates kept in state.
  - An answer parser for the tola number, husband name or ordinal.
  - Pack key `whichOne(options)`.
  - Seed: add a second Sunita in another tola. **Check every test that counts seeded women or visits.**
- **Tests:** ambiguous name asks; answering "Tola 3" picks the right one; a unique name doesn't ask; cancelling works from the new phase.

### F5 Big tap buttons after two failures
- **Behaviour:** after two unclear replies, the screen shows large buttons for the current question ("Yes" / "No" / "Later", or the month numbers 1–9).
- **Build:** `samplesFor()` in `components/App.tsx` already switches chips by phase. Add a large-button variant when `misses ≥ 2` or the question has been retried; each tap sends the same text as speech.
- **Tests:** the existing machine tests cover the flow; one render test for the variant.

### F6 Correct a saved visit by voice (stretch)
- **Her moment:** *"Oh, Sunita's weight was 62, not 60."*
- **Behaviour:** *"Sunita ka vajan 62 karo"* → *"Sunita Devi's weight changed to 62 kilos."* Alerts are re-checked: a BP change can add or remove a referral.
- **Build:**
  - A command: name, a field value and `change`.
  - Edits her latest visit (today's first) and records it in `corrections`.
  - Re-runs `evaluateAlerts`.
- **Tests:** a weight change; a BP change that creates an alert; an unknown woman; nothing to correct.

### F7 Accuracy meter (stretch)
- **Behaviour:** on the registers screen and in the Friday briefing: *"Didi understood you 93% of the time this week."*
- **Measure:** the share of fields saved without a correction (read-back corrections plus F6 corrections) over the last 7 days.
- **Build:** a pure function in `lib/data/registers.ts`; the read-back corrections are counted in the flow and stored on the visit.
- **Tests:** a known history gives a known percentage.

**Finale order:** F0.1 → F0.2 → F1 → F2 → F3 → F4 → F5; then F6 and F7 if there's time. Every step runs `npm test`, `tsc`, lint and build, and the demo script (`pitch/demo-script.md`) gets a beat for F1 and F2.

---

## Pilot features (first 3 months)

### F8 Incentive meter, claim sheet and "Was I paid?"
- **Her moment:** *"How much have I earned, and was I paid?"*
- **Behaviour:**
  - After each save: *"This counts toward your antenatal visit incentive."*
  - A monthly view: earned, claimed and paid, by incentive head.
  - A claim sheet she can show or share: the list of visits per head.
  - She ticks what was paid; the briefing reminds her what's still owed after 30 days.
- **Build:**
  - `lib/rules/incentives.ts`: per-state configuration of `{ head, amount, qualifies(visit) }`. **Amounts come only from the state's own incentive order; there are no default figures in code.** Without a configured state, she sees counts, not rupees.
  - `Claim` entities (F0.1).
  - A new tab in `components/Registers.tsx`.
- **Later:** the claim is submitted to the ANM through the backend (F0.5).
- **Tests:** qualification rules per head; month boundaries; paid ticks persist.

### F9 Meeting-ready check
- **Behaviour:** two days before `settings.meetingDay`, the briefing adds *"Before the meeting: 3 entries to complete. Sunita's next visit, Rekha's weight."*
- **Build:** reads `pendingFields` from visits; it's a line in `briefing()`.
- **Tests:** the date window; nothing to complete means the line is absent.

### F10 Evening summary to share
- **Behaviour:** after 5 pm, or on *"aaj ka hisaab"*: *"Today: 3 visits, 1 referral, 2 entries complete."* A Share button opens WhatsApp (Web Share API) with the text, for her ANM group.
- **Build:** a command plus a function in `registers.ts`; `navigator.share`, falling back to copying the text.
- **Privacy:** names stay out of the shared text by default; counts only.
- **Tests:** counts for a known day; names absent.

### F11 "Add to my list" by voice
- **Behaviour:** *"Kamla, Tola 2, nayi pregnancy"* → a new woman with a visit due today: *"Kamla added in Tola 2. Visit due today."* And *"Kal Meena ke ghar jaana hai"* → a due date set for Meena.
- **Build:** commands using `newPregnancy`, the tola parser and existing date parsing.
- **Tests:** the new woman appears in the due list; an existing name updates rather than duplicating (asks if ambiguous, as in F4).

### F12 "Log it later" notes
- **Behaviour:** *"Raat ko Sunita ko hospital le gayi"* → *"Noted for the morning."* The next briefing says *"1 note to complete: Sunita, hospital, last night."* She completes it as a visit or dismisses it.
- **Build:** a `Note` entity; a command for sentences with `night`, or explicit *"note karo"*; the briefing line.
- **Tests:** a note is created, appears in the briefing and clears when done.

### F13 Urgent backup to the ANM
- **Her moment:** alone with a BP of 165/110.
- **v1 (local):**
  - On an urgent alert a button appears: "Tell ANM didi".
  - It opens WhatsApp (`wa.me` link to `settings.anmPhone`) with a prefilled message: name, tola, readings, alert, time.
  - She sends it herself; after she taps, she hears *"Message ready for ANM didi."*
- **v2 (backend):** the ANM gets a notification in her own view and can reply "seen", which the ASHA hears.
- **Consent:** always her tap; nothing is sent automatically.
- **Tests:** message content for each urgent alert; no phone set means the button explains how to add one.

### F14 Morning briefing at her chosen time
- **Behaviour:** a notification at `settings.briefingTime`; tapping it plays the briefing.
- **Build:** browsers can't reliably schedule a local notification, so this needs **Web Push**: a server cron sends a push at her time (F0.5). **Interim:** the briefing plays automatically on the first open of each day.
- **Tests:** the push schedule; the first-open-of-day logic.

### F15 Voice Seva: paid, consented practice clips
- **Her moment:** idle minutes between visits; extra income.
- **Consent flow:**
  - A spoken explanation in her language: what is recorded, who uses it, the pay, and that she can stop and delete.
  - An explicit yes, stored with the date and version.
  - Separate from the app's terms. Withdrawal deletes her clips.
- **Script bank:** short visit sentences about **fictional** women, generated from templates per language and reviewed by native speakers, varied in names, numbers, symptoms and code-mixing.
- **Recorder:** MediaRecorder; she reads a script; quality checks (length, loudness); upload via the sync queue.
- **Validation:** automatic speech-to-text compared with the script, plus a sample of human review; only validated minutes are paid.
- **Payment ledger:** minutes, amount and status, shown to her; payouts by UPI through a payments partner (needs KYC). Rate benchmark: ₹750–1,250 per recorded hour.
- **Data use:** a dataset we own (no patient data); licensing per `pitch/business.md`.
- **Tests:** consent gating (no recording without consent); withdrawal deletes; ledger arithmetic.

### F16 District dashboard
- **Who:** ANM, block and district health officials.
- **Shows:** high-BP cases, open and closed referrals, overdue visits, incomplete entries, and ASHAs who may need support. **Aggregates only, for their area.**
- **Build:** a separate route with role-based access (F0.5); read-only.
- **Not shown:** rankings of ASHAs, her location, her time in the app.

### F17 PIN lock with encrypted records
- **Behaviour:** a 4-digit PIN at open and after 5 minutes idle. Forgetting it means resetting, with records restored from sync (needs F0.5) or lost if local only (warn her).
- **Build:** records encrypted with WebCrypto (AES-GCM) using a key derived from the PIN (PBKDF2). A plain PIN screen over `localStorage` isn't protection, so encryption is the point.
- **Tests:** wrong PIN fails; data unreadable without the key.

### F18 Monthly recognition
- **Behaviour:** on the first briefing of the month, one positive line if earned: *"Last month you followed up every referral."* Never a comparison with other ASHAs.
- **Build:** a function over last month's visits; a pack line per achievement.

---

## Scale features (6–12 months)

### F19 Due date from the last period
- **Behaviour:** *"Aakhri mahwari 5 March"* → the month of pregnancy, the expected date (last period + 280 days) and the next check-ups by the national antenatal schedule *(verify the schedule against the MoHFW guideline before building)*.
- **Build:** a date parser for "last period"; `Patient.lmp` and `edd`; the due list uses the schedule.
- **Tests:** a known last-period date gives a known due date and month.

### F20 "Tell the family" and counselling audio
- **Behaviour:** after an alert, a button plays a short message for the woman and her family in their language: why she must go today, or why the iron tablet matters.
- **Blocked on content:** wording only from an official source (MoHFW / state guidance, the Mother and Child Protection Card), reviewed by a clinician. No invented advice.
- **Build:** pack lines per alert; pre-recorded audio per language (also cuts the voice cost).

### F21 WhatsApp channel
- **Behaviour:** she sends a voice note to the Bol Didi number; it replies with a voice note and text read-back; she answers "haan". The briefing arrives as a WhatsApp message.
- **Build:**
  - WhatsApp Business Cloud API webhook at `app/api/whatsapp/route.ts`.
  - The voice note goes through `transcribe`, then the same `step()` machine, with each ASHA's flow state kept on the server.
  - The reply goes through `speak`.
  - Proactive briefings need approved message templates (charged per message).
- **Needs:** Meta business verification, the state's agreement, F0.5.
- **Tests:** a webhook replay suite with recorded payloads.

### F22 Newborn and immunisation visits
- **Why:** more of her register on the same engine; the candidate to build at the finale itself.
- **Build:**
  - Generalise the fixed `FieldKey` list into a per-visit-type schema: fields, required fields, questions, danger rules and words in all 10 packs.
  - The antenatal visit becomes one type.
  - Danger rules for newborns come from official guidance only.
- **Tests:** the existing antenatal tests pass unchanged on the new schema, plus new-type tests.

---

## Not planned: real-visit audio for training
Recording her actual visits would capture the pregnant woman's health details. It needs the ASHA's opt-in, the woman's consent, removal of names and readings, and a legal review. Voice Seva (F15) gets training data without any of this.

## For every feature
- Strings in all 10 packs; non-Hindi/English wording on the native-speaker review list.
- Tests in `lib/**/*.test.ts`; `npm test`, `tsc`, lint and build pass.
- `decision.md` entry for anything with a trade-off; `flow.md` updated when the data flow changes; `context.md` log.
- No feature adds tracking of her location, her time in the app, or rankings of ASHAs.
