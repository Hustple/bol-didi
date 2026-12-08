# Decisions

What we decided, why, and what it costs us. Read the trade-offs before changing any of these.

Decisions D1 to D16 were written up on 2026-12-05 by reading the code as it stood at commit `eebd1ef`. The reasons come from the code comments and the README. Where a reason is my inference and not written in the code, it says so.

## How to add a decision

Copy this block to the bottom. Number decisions in order. Never delete one: if a decision is reversed, set its status to `Replaced by Dn` and add the new one.

```
## Dn. <short title>
- Date: yyyy-mm-dd
- Status: Active | Replaced by Dn | Under review
- Where: <files>

Decision: what we chose.
Why: the problem it solves.
Trade-offs: what we gave up or what can break.
Watch out: what to check before changing it.
```

---

## D1. Fixed rules in code decide alerts, never the language model
- Date: 2026-11-29
- Status: Active
- Where: `lib/rules/alerts.ts`

Decision: Referral and danger alerts (`bp_severe`, `bp_high_with_signs`, `bp_high`, `bleeding`, `fever`, `ifa_missed`) are fixed thresholds in code. Claude only extracts fields. It is never asked whether a woman is in danger.

Why: An alert must be predictable, testable and the same every time. A model can be wrong or inconsistent, and a missed referral is the worst failure this app can have.

Trade-offs: The rules know only what we wrote. Danger signs outside the 8 symptom codes are not detected. The thresholds (140/90 high, 160/110 severe) are **illustrative, not clinical**.

Watch out: A real deployment must take its thresholds from the programme's antenatal protocol. Change `LIMITS` and `evaluateAlerts` together, and update the tests.

## D2. Impossible values are dropped and asked again, never saved
- Date: 2026-11-29
- Status: Active
- Where: `lib/rules/alerts.ts` (`isPlausible`), `lib/flow/machine.ts` (`merge`)

Decision: Systolic must be 70 to 250, diastolic 40 to 140, and diastolic below systolic. The month must be 1 to 9 and the weight 30 to 150 kg. The next visit must fall within 0 to 150 days. A value outside these ranges is treated as misheard: it is removed from the draft and the field is asked again.

Why: The main risk is a misheard number. For example, "150" heard as "15".

Trade-offs: A real but extreme reading cannot be entered. This is acceptable for a prototype, but a real deployment needs an override path.

## D3. Every entry is read back before it is saved
- Date: 2026-11-29
- Status: Active
- Where: `lib/flow/machine.ts`, `lib/flow/speech.ts`

Decision: After she speaks, the app reads the fields back and asks "Is that right?". She can correct one field, and only that field is read back again. Weight, symptoms and IFA (`QUICK`) are echoed in passing. BP, month, name and next visit always get their own yes/no turn.

Why: Reading back catches transcription errors before they reach the register.

Trade-offs: Each visit takes more turns. The `QUICK` list trades safety for speed on the fields that do not drive alerts or dates.

## D4. Two readers check each other when keys are set (Claude + rule parser)
- Date: 2026-11-29
- Status: Active
- Where: `lib/extract/understand.ts` (`reconcile`)

Decision: With keys set, Claude's reading wins, but the rule parser always runs too. If they disagree on a number (BP, month, weight, next visit), that field's confidence is capped at 0.5 and it shows amber. If only the rule parser found a field, its confidence is capped at 0.6.

Why: Claude can hallucinate or "repair" a number into a likely one. The rule parser is dumb but predictable, so a disagreement is a signal to ask.

Trade-offs: More amber fields and more confirmation turns, even when Claude was right.

Watch out: The thresholds `CONFIDENT = 0.7` (machine.ts), `DISAGREED = 0.5` and `RULES_ONLY = 0.6` work together. Rules-only fields deliberately land below `CONFIDENT`.

## D5. Without keys the app still works end to end
- Date: 2026-11-29
- Status: Active
- Where: `app/api/health`, `lib/voice/stt.ts`, `lib/voice/tts.ts`, `lib/extract/understand.ts`

Decision: There are two voice modes. Browser mode uses Chrome's Web Speech API, the rule parser and the browser's voices. Hosted mode uses ElevenLabs Scribe, Claude and ElevenLabs TTS. Each API route returns `key_not_set` without its key, and the client falls back to the browser engines.

Why: Hackathon judges must be able to run `docker compose up` with no keys. An outage or slow model also must not break a visit.

Trade-offs: Browser mode needs Chrome and a network connection. It can only speak a language the device has a voice for; otherwise the reply is shown as text. Free speech in non-Hindi languages is read through a word list, which is much weaker.

## D6. Claude calls time out after 9 seconds and fall back to rules
- Date: 2026-11-29
- Status: Active
- Where: `lib/extract/understand.ts` (`LLM_TIMEOUT_MS`)

Decision: If `/api/extract` is slow, fails or returns an error, the rule parser's answer is used. Short replies (at most 4 words, no fields, intent yes/skip/cancel) skip Claude entirely. A "no" still goes to Claude, because it may carry a correction.

Why: This is a spoken exchange, so latency matters. A 9-second silence is already long.

Trade-offs: On a slow network you silently get the weaker reader. The UI chip shows the mode, but not each fallback.

## D7. Patient data lives only in the browser's localStorage
- Date: 2026-11-29
- Status: Active
- Where: `lib/data/store.ts` (key `boldidi.v2`)

Decision: There is no database and the server stores nothing. Five fictional women are seeded on first load.

Why: There is no patient data on any server and no backend to run. It suits a demo.

Trade-offs: Data is lost if browser storage is cleared and does not sync between devices. If storage is full, the save fails silently (`saveDb` catches the error), and the visit stays only on screen for that session. In hosted mode, transcripts and audio still go to ElevenLabs and Anthropic.

Watch out: If the stored shape changes, bump the key (`v2` → `v3`), as was done when alerts became codes. Otherwise old data will load in the wrong shape.

## D8. Alerts are stored as codes, rendered per language
- Date: 2026-11-29
- Status: Active
- Where: `lib/types.ts` (`Alert`), `lib/i18n/packs/*`

Decision: A saved visit stores `{code, level, bp, signs}`, not sentences.

Why: The same visit must show correctly when the screen language is switched.

Trade-offs: Old stored data that used text alerts was dropped by bumping the storage key.

## D9. The conversation is a pure state machine
- Date: 2026-11-29
- Status: Active
- Where: `lib/flow/machine.ts` (`step`)

Decision: `step(state, heard, ctx) → {state, say, listen, saved?, newPatient?}`. It does no I/O and has no clock of its own: the date and ID generator are passed in through `ctx`.

Why: Every branch can be unit tested (`machine.test.ts`, `languages.test.ts`).

Trade-offs: `components/App.tsx` (663 lines) carries all the side effects: mic, speaker, storage and the hands-free loop. That is where bugs that tests don't catch will live.

## D10. The rule parser is written for Hindi/Hinglish; other languages map onto it
- Date: 2026-11-29
- Status: Active
- Where: `lib/extract/lexicon/*`, `lib/extract/rules.ts`

Decision: Before parsing, every word in Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam or Punjabi that means a known concept is replaced with the parser's Hindi word. For example, "மாதம்", "মাস" and "నెల" all become "mahina".

Why: One set of tested rules serves ten languages.

Trade-offs: The parser only understands the words in the lexicon. Grammar, word order and number words in those languages are weak without Claude.

Watch out: Every value in `CANON` must be a word the parser's glossaries already contain.

## D11. Names are matched across scripts by sound
- Date: 2026-11-29
- Status: Active
- Where: `lib/extract/script.ts`

Decision: Any Brahmic script is shifted onto Devanagari, then reduced to a sound key. Voicing and aspiration collapse, and "c" and "s" merge. Dental and retroflex consonants stay apart.

Why: A Tamil engine writes Sunita as "சுனிதா", but the register has "सुनीता देवी".

Trade-offs: Two different women with similar-sounding names can collide. That is fine for 5 women, but it needs disambiguation at village scale.

## D12. Numbers are spoken as words in her language
- Date: 2026-11-29
- Status: Active
- Where: `lib/voice/spellout.ts`, `lib/voice/spellout-rules.ts` (generated by `scripts/spellout-rules.mjs` from CLDR)

Decision: Before TTS, digits are converted to words ("150" → "एक सौ पचास"). The screen keeps digits.

Why: Voice engines read digits in English even in the middle of a Hindi sentence.

Trade-offs: `spellout-rules.ts` is 910 generated lines. Regenerate it with the script instead of editing it by hand.

## D13. Background voices cannot change a record
- Date: 2026-11-29
- Status: Active
- Where: `lib/flow/machine.ts` (`retries`, `misses`)

Decision: In a reply window, anything that is not a yes, a no or a correction is ignored and the question repeats once. A gap question that fails twice leaves the field `pending`. Two utterances in a row with no fields while idle switch to guided mode, which asks field by field starting with the name.

Why: The ASHA is in a home with family members talking.

Trade-offs: A genuine answer that the parser doesn't understand gets ignored too.

## D14. A hands-free reply window of 6 seconds
- Date: 2026-11-29
- Status: Active
- Where: `components/App.tsx` (`autoStop({ silenceMs: 1400, waitMs: 6000 })`)

Decision: After the app asks something, the mic opens by itself. It stops after 1.4 s of silence once she has spoken, or after 6 s if she says nothing.

Why: Her hands may be busy.

Trade-offs: A slow speaker may get cut off at 1.4 s. Noise can keep the mic open.

## D15. TTS model depends on the language
- Date: 2026-11-29
- Status: Active
- Where: `app/api/speak/route.ts`

Decision: `eleven_flash_v2_5` is used for English, Hindi and Tamil, and `eleven_v3` for the other languages. The voice is slightly slow (speed 0.9) and stable. With no voice configured, the first premade female voice on the account is used and cached in memory.

Why: Flash is faster but only covers those three languages.

Trade-offs: The other languages are slower to respond. The voice can change if the ElevenLabs account's voice list changes.

## D16. Keys stay on the server; deployed on Vercel and Docker
- Date: 2026-11-29
- Status: Active
- Where: `app/api/*`, `lib/server/config.ts`, `Dockerfile`, `next.config.ts` (`output: "standalone"`)

Decision: The browser only calls this app's own `/api` routes. The app is live at <https://bol-didi.vercel.app>. Docker uses the standalone output.

Why: API keys never reach the browser.

Trade-offs: There is no rate limiting or authentication on the `/api` routes. Anyone with the URL can spend your Anthropic and ElevenLabs credits. **This needs fixing before wider sharing.** There is no middleware or proxy file. `extract/route.ts` only passes on Anthropic's own 429 errors. *Update 2026-12-05: a per-address rate limit was added; see D18.*

---

## Open questions (not yet decided)

- Where should the alert thresholds come from for a real deployment?
- ~~How should rate limiting or authentication on `/api/*` work before the app is shared publicly?~~ A per-address limit was added (D18); authentication is still open for a real deployment.
- Which model is the default for understanding: Opus 5.5 or Haiku 5.5 (D17)? Needs a measured hosted run.
- Should visits sync to a server? Offline queueing is listed as "next" in the README.
- Newborn and immunisation visits, Bhojpuri and Urdu are listed as next in the README.

---

## D17. Model choice for understanding: Opus 5.5 by default, Haiku 5.5 is the candidate
- Date: 2026-12-05
- Status: Under review (decide after a measured hosted run)
- Where: `lib/server/config.ts` (`ANTHROPIC_MODEL`), `app/api/extract/route.ts`

Decision: Keep `claude-opus-5-5` as the default for now, with `effort: "low"` (already set). Its fixed system prompt (~830 tokens, above the 512-token minimum) is now marked for prompt caching. Switch to `claude-haiku-5-5` if the measured turn latency or cost is too high.

Why: Haiku 5.5 costs about 40× less per token ($0.10/$0.50 vs $4/$20 per million) and should answer faster in a spoken exchange. The rule parser cross-checks every number anyway (D4), so a smaller model's mistakes on numbers turn amber instead of being saved silently.

Trade-offs: Haiku may read messy Tamil or Malayalam free speech less well than Opus. That is exactly where the rule parser is weakest too (D10). Caching saves cost and time only on turns that arrive within the cache lifetime (5 minutes).

Watch out: Measure before switching: the "How this is running" panel shows per-step ms, and the server logs `[bol-didi] extract usage` per call. Test non-Hindi languages with the candidate model.

## D18. Per-address rate limit on the paid routes
- Date: 2026-12-05
- Status: Active
- Where: `lib/server/ratelimit.ts`, used by `app/api/{transcribe,extract,speak}`

Decision: 60 requests per minute per address per route (`RATE_LIMIT_PER_MINUTE` overrides it), in memory. Over the limit: 429 with `Retry-After`.

Why: The public URL plus keys meant anyone could spend the Anthropic and ElevenLabs credits (D16). A shared token would have broken the public link for judges.

Trade-offs: On Vercel each running instance counts separately, so it's a brake, not a hard global cap. Behind one shared IP (a venue's Wi-Fi), several judges share one allowance, but 60 a minute is several visits' worth. A 429 is not an error to her: the client falls back to browser speech, the rule parser and the browser voice.

## D19. A self-correction in the same breath: the later value wins, shown amber
- Date: 2026-12-05
- Status: Active
- Where: `lib/extract/rules.ts` (`correctionEnd`, `readNumbers`)

Decision: After a correction marker ("nahi nahi", "no no", "matlab", "sorry", "wait", "actually", "galat", "I mean", and any language's doubled "no", which the lexicon reads as "nahi"), the rest of the utterance is read again on its own. A number field found there replaces the earlier one, with confidence capped at 0.6 so it shows amber. A bare value after the marker ("matlab aathva", "nahi nahi, 140 90") is read as the field spoken just before the marker.

Why: Before this, "BP 150 by 95, nahi nahi, 140 by 90" saved 150/95 at 0.9 confidence in no-key mode: a wrong BP shown as certain.

Trade-offs: A single "nahi" is deliberately not a marker, because "sujan nahi" is a denial, not a correction. A filler "matlab" changes nothing unless a different value follows it. Only number fields (BP, month, weight, next visit) are corrected this way; names and symptoms are not.

## D20. Audio cues for mic open, mic closed and saved
- Date: 2026-12-05
- Status: Active
- Where: `lib/voice/cues.ts`, `components/App.tsx`

Decision: Short quiet WebAudio tones: rising when the mic opens, falling when it closes, a three-note chime on save. In the reply window the tone plays before the mic opens, so it isn't recorded.

Why: Hands-free use means she may not be looking at the screen.

Trade-offs: On a hold-to-talk press the tone overlaps the very start of the recording (quiet, about 0.2 s). The first tap of a session may play the tone slightly late while the browser starts its audio.

## D21. Compete on execution and proof, not novelty; the demo stays antenatal, the pitch widens
- Date: 2026-12-09
- Status: Active
- Where: `pitch/`, the deck, the finale plan in `context.md`

Decision: Don't present Bol Didi as a new idea. Present it as the version that works: "Not a form filler: a register that listens, reads back and catches the referral." Show the differentiators live: 10 languages, mid-sentence correction, read-back with one-field correction, works without AI keys, ₹3–11 per visit. Widen the *pitch* to the ASHA's whole register burden (newborn and immunisation visits too; other frontline workers and referral follow-up as vision), but keep the *demo* on the antenatal visit. Before the finale, the top priority is evidence from at least one real ASHA.

Why: Similar projects exist: *Sakhi* (Hindi voice-to-form for ASHAs, Kaggle Gemma 4 Good, May 2026) and other voice-health hackathon entries. The finale is built and demoed in person before Wispr leadership, AI founders and investors, and the only stated value is "a product millions of people could use". A working, proven product beats a novel one there.

Trade-offs: There's no unique-idea story to lean on, so the demo has to land perfectly. The widened claims are vision, not product: say them that way. Time spent on real-ASHA proof is time not spent on new features.

Watch out: Don't build a second visit type (newborn) before the proof, browser and keyed-run steps are done; it's a candidate for the finale build instead. Recheck the competitor landscape if the finale problem statement changes the track.

## D22. A spoken morning briefing, built from the saved visits, with referral follow-up
- Date: 2026-12-09
- Status: Active
- Where: `lib/data/registers.ts` (`isBriefing`, `briefing`), `lib/flow/machine.ts` (`fromRest`), the `overdue`/`checkReferred` pack strings, the `work` lexicon concept

Decision: "Aaj ka kaam batao" (or "work", "plan" in any of the 10 languages) speaks her day: who is due today (reusing each pack's `dueSome`/`dueNone`), who is overdue, and who was referred at her last visit, with "check she went". It's triggered in `fromRest` only when the sentence has no visit fields, so it can never start or interrupt a visit. Plain code, no AI call. It's also the first idle chip ("Ask for today's plan").

Why: It turns the app from a form she fills into one that helps plan her day, and it closes the referral loop: an alert is only useful if someone checks the woman reached the PHC. It reuses existing data, so it can't add a new failure mode to the demo.

Trade-offs: Only two new sentences per language (`overdue`, `checkReferred`); the non-Hindi/English phrasings still need native-speaker review. A woman stays on the referral list until a new visit is recorded for her; there's no "she went" button yet.

Watch out: The "next-step guidance on alerts" idea needed no code: every alert string already says the next step (e.g. "Refer her to the PHC today"). Don't add new clinical advice (such as "call 108") without a source.

## D23. Price at ₹25 per ASHA per month, anchored to what states already spend
- Date: 2026-12-09
- Status: Active (hypothesis to test in the pilot)
- Where: `pitch/business.md` (Pricing section), deck slides `model` and `money`

Decision: Drop the ₹1,000-a-year figure. Charge the state ₹25 per ASHA per month (₹300 a year), district dashboard included; pilot about ₹5 lakh for 6 months and 1,500 ASHAs; the ASHA never pays.

Why: ₹1,000 had no anchor. The anchors found: Maharashtra already pays ASHAs ₹250 a month for data entry; ASHA data allowances are ₹100–200 a month; the Centre's ASHA incentive is ₹3,500 a month; CommCare lists $2 per extra user a month. ₹300 a year is a tenth of Maharashtra's data-entry stipend, and saving her one data-entry day a month (₹50) is worth twice the price.

Trade-offs: Revenue is smaller (one large state is about ₹3 Cr a year, all ASHAs about ₹31 Cr), so the upside story moves to other frontline cadres. The price only works on the cheaper stack: today's default (Opus + premium voices, ₹170–600 per ASHA a year) loses money at ₹300.

Watch out: This makes D17 (Haiku over Opus), pre-recording fixed phrases and BHASHINI requirements before scale, not nice-to-haves. Recheck the anchors against the target state's own NHM plan before quoting it.

## D24. Finale features: trend, referral closing, quiet mode, "which Sunita", tap buttons
- Date: 2026-12-09
- Status: Active
- Where: `lib/flow/commands.ts` (new), `lib/flow/machine.ts` (phase `choosing`, trend in `finalize`), `lib/extract/rules.ts` (`matchPatients`, `pickChoice`), `lib/flow/speech.ts`, `lib/data/store.ts` (v3), `components/App.tsx`, `components/VisitCard.tsx`, `components/Registers.tsx`, all 10 packs and 9 lexicons

Decision: Build F1–F5 from `features.md` before the finale.
- **Trend:** at save, compare with her last recorded BP. A change of 10+ systolic or 5+ diastolic is said ("up from 142 over 92 on …"); information only, alerts unchanged.
- **Close a referral:** "Pooja PHC gayi thi" closes the referral on her *latest* visit, which the briefing and monthly report then respect.
- **Quiet mode:** a header switch, or "chup" by voice; replies go to the screen with a vibration.
- **"Which Sunita?":** when several women match, a new `choosing` phase asks by husband's name or tola. The answer can be the tola number, the husband's name, the full name or "pehli/doosri".
- **Big buttons:** large answers appear after one unusable reply.

The non-visit sentences moved into a command layer (`runCommand`) tried before a visit starts.

Why: The other teams in this hackathon have voice entry, read-back and danger flags. These features show the product remembers her women, closes the referral loop and fits the real setting (shared names, family listening, noise).

Trade-offs:
- The seed has a sixth woman (Sunita Kumari, Tola 1), so "Sunita" alone now asks which. The demo's "Sunita Devi" lines are unaffected.
- Storage moved to `boldidi.v3`; v2 data still loads, without the new woman.
- Voice "chup" turns quiet mode on only; turning it off is the switch.
- Closing uses the latest visit only: an older open referral isn't reachable by voice.
- Big buttons appear after one failed reply, not two, so they help sooner.

Watch out: The new `went`/`quiet` words and every new string in the 8 non-Hindi/English languages need native-speaker review. In quiet mode, the reply window still opens the mic after the buzz.


## D25. UI fitted to her phone, her light and her day
- Date: 2026-12-09
- Status: Active
- Where: `app/globals.css` (appended "Fitted to her phone" and "Night" sections), `app/layout.tsx` (viewport), `components/App.tsx`, `components/VisitCard.tsx`, `components/LanguageSheet.tsx`, `components/icons.tsx`, all 10 packs (`textSize`, `textSizeSample`, `resumed`, `theme*`), `lib/theme.ts`. Full rationale: [design.md](design.md).

Decision:
- Design at 360 px first; mic dock sized in three tiers (tall, short, landscape); page padded by the measured dock height; safe areas via `viewport-fit=cover`.
- Faint text raised from 2.6:1 to 4.8:1; BP never wraps; a three-step text size; more line-height for Indian scripts.
- Haldi only for "your turn": quiet mode "on" is now white with a crossed-out speaker.
- Field icons on the visit card; 20 ms buzz on mic press.
- The visit in progress is kept on the phone and restored after an interruption (same day, within 3 hours).
- "Try without a mic" and typing fold away on phones; the engine pill shows only on wide screens.
- Light and dark themes, her choice (Light / Dark / Auto, default Auto follows the phone), applied before first paint by an inline `<head>` script (`lib/theme.ts`).

Why: The audit at 360×780 showed demo controls dominating her screen after a visit, a dock taking 40% of a landscape screen, unreadable faint text, a broken BP reading, and no protection against the phone calls that interrupt real visits.

Trade-offs:
- On a phone the demo lines are one tap further away; the presenter opens "Try without a mic" once (it stays open).
- The theme is set by an inline script in `<head>`, so `<html>` has `suppressHydrationWarning`.
- A kept visit older than 3 hours is dropped silently.

Watch out: The new strings need native-speaker review. Check daylight readability on a real budget phone before the finale.

## D26. Offline, learned words, check-ins, ANM page, wellbeing (F23–F27)
- Date: 2026-12-09
- Status: Active
- Where: `public/sw.js`, `lib/learn/words.ts`, `lib/data/checkins.ts`, `lib/data/export.ts`, `components/CheckinCall.tsx`, `components/RegisterSheet.tsx`, `components/Wellbeing.tsx`, `app/checkin/page.tsx`, `components/App.tsx`, `components/Registers.tsx`, `components/LanguageSheet.tsx`, `lib/voice/stt.ts`, `lib/voice/tts.ts`, all 10 packs. Spec: `features.md` F23–F27.

Decision: Build all five, modelled on patterns that won comparable hackathons. Offline and learned words are the finale's live proof; the check-in is a working demo of a pilot feature; the ANM page shows fit with the paper system; the wellbeing check shows care for the worker.

Why: Judges reward offline use, visible adaptation and closing the loop. The ANM page answers "will the system accept it?". Wellbeing reflects how hard the job is.

Trade-offs:
- Offline speech recognition depends on the browser: newer Chrome can do it on the phone; otherwise typing and tap answers carry the visit. The service worker runs only in production builds (`npm run build && npm start`), not in `npm run dev`.
- Learning can learn a wrong meaning; it is limited to two narrow moments, shown as it happens, and every word can be forgotten.
- The check-in demo runs in a browser tab on the same device; the pilot needs an IVR provider and the woman's consent to be called.
- The ANM page's columns follow the paper register as we understand it, not a verified state format.
- Wellbeing answers are deliberately not kept, so there is no data on it.

Watch out: The 108 and Tele-MANAS 14416 numbers are national; confirm for the pilot state. Every new string in the 8 non-Hindi/English languages needs native-speaker review, the check-in questions first (they are clinical).
