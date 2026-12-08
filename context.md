# Context

A running save point. Update it often: after each meaningful step, before a long task, and whenever a session is getting long. The next session (yours or an agent's) should be able to read only this file and carry on.

**Rule:** Keep "Now" and "Next" short and current. Move finished items into the Log. Put each entry's newest information at the top.

Related files: [decision.md](decision.md) (why things are the way they are) · [flow.md](flow.md) (how data moves) · [design.md](design.md) (why the screen looks the way it does) · [README.md](README.md) (how to run).

---

## Now

_What is being worked on right now. One to three lines._

- 2026-12-09: **F23–F27 built (D26)**: airplane mode, "Didi learns your words", the woman's phone check-in (demo), register page for the ANM, weekly "How are you?". 243 tests, tsc, lint, build pass; offline verified on a production build. Not committed.
- 2026-12-09: **UI redesigned around her (D25, `design.md`)**: phone tiers, light/dark/auto theme switch, text size, field icons, visit kept through interruptions. 232 tests, tsc, lint, build pass. Not committed.
- 2026-12-09: **morning briefing added (D22)**, not yet committed; usage map published (https://claude.ai/artifact/HCXNo2SoGfeoTc9iG6ZTuv, source `pitch/usage-map.html`). 199 tests, tsc, lint and build pass.
- 2026-12-09: preparing for the **finale on 13 Dec 2026** (built and demoed in person). All code work is merged to `main` (PR #1). Still open: real-ASHA proof, browser check, keyed run, Vercel redeploy. Whether the team was shortlisted hasn't been confirmed in these notes.

## Next

_The next concrete steps, in order._

0. **Rehearse the new demo beats (D26):** airplane mode needs `npm run build && npm start` and one online visit first; "sunitha devi" → "nahi, Sunita Devi" shows learning; check-in link on the due list → briefing. Get the check-in questions reviewed by a native speaker per language.
0b. **UI redesign (D25) and finale features F1–F5 (D24) are built, not committed.** Check the phone UI on a real budget Android in daylight; the presenter should open "Try without a mic" once before the demo (it is folded on phones now). Rehearse the optional demo beat in `pitch/demo-script.md`; get the new strings reviewed.

1. **Get one real ASHA on record (top priority, D21).** A 15-minute call: she says one visit in her own language, run it through the app, quote her reaction (with consent). This is the proof most competing entries lack.
2. **Try it in Chrome** (`npm run dev`, no keys): type "Sunita Devi, saatva mahina, BP 150 by 95, nahi nahi, 140 by 90" → the card should show 140/90 in amber. Check the tones play and the timings show in "How this is running".
3. **One hosted run with keys** (`.env`): note the Σ ms per turn and the `[bol-didi] extract usage` log lines. Fill the **[measure]** gaps in `pitch/qa.md`, then decide D17 (Opus or Haiku).
4. **Fill in `pitch/wispr.md`** (your own Flow usage and 1–2 observations; only you can write this).
5. Record a backup screen video of the demo (`pitch/demo-script.md` checklist).
6. **Check Vercel:** in the dashboard, is there a new production deploy from `main`? GitHub shows no Vercel deployments or checks on this fork, so the project may be linked elsewhere. If not, redeploy, or connect the project to `Hustple/bol-didi` with `main` as the production branch.
7. **Reframe the pitch scope:** slide 2 and `pitch/business.md` around the ASHA's whole register burden (newborn and immunisation visits too). Other frontline workers and referral follow-up go in as vision only. The demo stays antenatal.
8. **Prepare to build at the finale:** the newborn home visit is the candidate (new fields, danger rules, words in all 10 language packs, tests). Plan it, but don't build it before steps 1–5.
9. Get the new `overdue` / `checkReferred` / briefing sample strings checked by native speakers (8 languages beyond hi/en).
10. Optional (P2): romanized Tamil/Kannada words in `lib/extract/lexicon/ta.ts` and `kn.ts`.

## Blocked / dead ends

_Anything tried that did not work, and why, so nobody tries it again._

- _(none yet)_

## Project snapshot

_Update this when something here changes._

| | |
|---|---|
| What | Bol Didi: a voice register for ASHA health workers. She speaks an antenatal visit; the app fills the register, reads it back, flags referrals |
| Why | Wispr Flow x Scaler "Build for Bharat" hackathon, Round 2, theme: Healthcare access |
| Live | <https://bol-didi.vercel.app> (hosted voice mode) |
| Stack | Next.js 16.4.6, React 19.3, TypeScript, zod 4, `@anthropic-ai/sdk`, vitest 5. No database (browser localStorage) |
| Languages | en, hi, bn, mr, te, ta, gu, kn, ml, pa |
| Run | `npm install && npm run dev` → <http://localhost:3000> in Chrome. Or `docker compose up` |
| Check | `npm test` · `npx tsc --noEmit` · `npm run lint` · `npm run build` |
| Keys | Optional. `.env` from `.env.example`: `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`. There is no `.env` locally as of 2026-12-05 |
| Git | `origin` = github.com/Hustple/bol-didi, `upstream` = lakshay007/bol-didi. `main` at `8fa04a6` (PR #1 merged). For a fork, `gh pr create` targets upstream by default: always pass `--repo Hustple/bol-didi --base main` |
| Health | 2026-12-05 (after this session's changes): 188/188 tests, typecheck, lint and build pass. UI changes (tones, timings panel) not yet checked in a browser |
| Hackathon | **"India Runs on Voice"** (Scaler × Wispr Flow), first edition, so there are no past winners. Rounds 1–2 online (build due 29 Nov, shortlist 2 Dec). **Finale on campus 13 Dec 2026:** "Shortlisted teams build and demo in person, in front of Wispr leadership, AI founders and investors." No published judging criteria; stated values: "a product millions of people could use", "Build something India uses". Top 15 share ₹30 L (₹7 L / 5 L / 3 L, then ₹1.25 L each), plus an investor pitch, a Singapore trip and a Wispr interview. Healthcare track example: "symptom intake in regional languages". <https://hackos.scaler.com/wispr/> |
| Competitors | ASHA voice-to-form is **not new**. *Sakhi* (Kaggle Gemma 4 Good, May 2026; self-reported): Hindi only, GPU workstation at 15–25 s per visit, no correction workflow for the ASHA, synthetic and role-play tests only. <https://dev.to/tushar9802/building-sakhi-hindi-voice-to-form-for-indias-asha-workers-solo-in-six-weeks-2685>. Also RakshakAI (phone-call health, GSMA Hackathon 2025 winner) and HealthSpeak AI (voice patient history, Ekathon 2025 runner-up) |
| Pitch | `pitch/demo-script.md`, `pitch/qa.md`, `pitch/business.md`, `pitch/wispr.md` (template). Deck: <https://claude.ai/artifact/FnFYAGjzdknov7YNwiG2nD> (private to you until shared) |

## Gotchas

_Things that cost time or are easy to get wrong._

- **Next.js 16 is newer than most training data.** `AGENTS.md` says to read `node_modules/next/dist/docs/` before writing Next code. `next dev` rewrites that block in `AGENTS.md`.
- **Changing the stored data shape?** Bump the localStorage key `boldidi.v2` in `lib/data/store.ts`.
- **`lib/voice/spellout-rules.ts` is generated.** Regenerate it with `scripts/spellout-rules.mjs`; don't edit it by hand.
- **Adding a UI string** means adding it to all 10 packs in `lib/i18n/packs/`, or the build fails.
- **Adding a lexicon word:** its canon value must already exist in the parser's glossaries (`lib/extract/lexicon/index.ts` `CANON`).
- **Alert thresholds are illustrative**, not clinical (`lib/rules/alerts.ts`).
- **`/api/*` is rate-limited per address (D18) but has no authentication.** The limit is in memory, so on Vercel it is per instance, not global.
- **Cost and latency figures in `pitch/` are estimates** until a keyed run is measured. Don't present them as measured.
- **Time saved per visit is an assumption** (no published ASHA figure). Say it as a range to validate in a pilot.
- **The idea isn't unique.** Judges may have seen ASHA voice-to-form apps. Lead with the live mid-sentence correction, the read-back, 10 languages and real-ASHA proof, not the concept (D21).
- **No judging criteria are published.** Don't claim to know them; ask mentors and judges on the day what they weigh.
- Browser voice mode needs **Chrome** and a network connection. Firefox has no speech recognition.
- The VS Code Simple Browser pane shows the app but **can't use the mic**; use Chrome for voice.

---

## Log

_Newest first. One entry per session or milestone: date, what was done, what was learned, where it was left._

### 2026-12-09: offline, learned words, check-ins, ANM page, wellbeing (D26)
- Built F23–F27 (see features.md). New: `public/sw.js`, `lib/learn/words.ts` (+test), `lib/data/checkins.ts` and `lib/data/export.ts` (+tests), `/checkin` page, `RegisterSheet`, `Wellbeing`. Storage: `boldidi.words`, `boldidi.checkins`, `boldidi.settings.sentAt` / `.wellbeing`.
- Verified in headless Chrome: name learned from a correction and used next time; check-in in a second tab tops the due list and opens the briefing; the ANM page lists the month's visits; wellbeing appears after a calm visit, helpline on "Hard week"; production build reloads and records a visit with the network off.

### 2026-12-09: UI designed around her (D25)
- Audit at 360×780, 412×915, 800×1280, 780×360: demo chips and typing dominated the phone after a visit; the engine pill was jargon; the dock took 40% of landscape height; `--faint` was 2.6:1; BP "150/95" wrapped to two lines; the quiet switch used haldi; no safe-area insets (no `viewport-fit`); a phone call lost the visit.
- Fixed all of it: try/typing fold into one line on phones; engine pill wide-only; dock tiers (88/76/62 px mic) and page padded by the measured dock (`--dock-h`); `viewport-fit: cover` with safe-area padding; faint 4.8:1; BP nowrap; quiet "on" is white with a new `SpeakerOffIcon`; field icons (`FieldIcon`); text size 100/112.5/125% in the language sheet (`boldidi.settings.text`); Indic line-height 1.65; draft kept in `boldidi.draft` and restored same day within 3 h with a `resumed` note; 20 ms buzz on mic press; light/dark/auto theme switch in the language sheet (`lib/theme.ts`, `data-theme` set before paint, status bar colour follows); the wordmark hides (container query) when Tamil at 125% leaves no room.
- New strings `textSize`, `textSizeSample`, `resumed`, `theme`, `themeLight/Dark/Auto` in all 10 packs (need review). Wrote `design.md`. Screenshots checked in headless Chrome at six sizes, light/dark, hi, ta 125%, ml.

### 2026-12-09: morning briefing and the usage map
- Built F0.1, F0.2, F0.4 and F1–F5 (D24): trend versus last visit, closing a referral by voice, quiet mode, "which Sunita?" (new `choosing` phase, sixth seeded woman Sunita Kumari), big tap buttons. Storage is now `boldidi.v3` (v2 still loads). 232 tests pass (new tests in machine.test and in languages.test for all 10 languages); tsc, lint, build pass; driven in headless Chrome: which-Sunita buttons, trend line, "was 142/92", referral closing and the 360px header all work.
- Wrote `features.md`: all 22 features plus 5 foundations, each with behaviour, files to change, tests, effort and phase. Finale order: F0.1 → F0.2 → F1 trend → F2 close referral → F3 quiet mode → F4 which Sunita → F5 tap buttons; F6/F7 stretch. Key constraint: no backend today, so pilot features F14–F16 and Voice Seva wait on F0.5.
- Wrote `pitch/product-plan.md`: her day hour by hour, four reasons she returns daily (money meter, nothing done twice, ANM backup, recognition), fair data plan (scripted paid "Voice Seva" clips we own; corrections via contract clause; no real-visit audio by default), what we never do, metrics, build order. Same-hackathon competitors found: ASHA-Voice (TALQ), ASHA Voice Register (TN), ASHA Awaaz, AshaNote.
- Monetization written up: `pitch/business.md` → "How we make money, specifically" then re-priced with benchmarks (D23): ₹25 per ASHA per month paid by the state, pilot ≈ ₹5 lakh, one state ≈ ₹3 Cr/yr; needs the cheaper stack (Haiku, pre-recorded prompts, BHASHINI). Data stance: sell insight, never records. Deck slide 6 "How we make money" (`money`) and slide 5's note updated. Added six data streams D1–D6 (dashboard, outcome verification, programme monitoring reports, government-system sync, research access, consented speech data) to business.md and deck slide 7 (`data`).
- Built the spoken morning briefing (D22): "aaj ka kaam batao" → due today, overdue, referred-last-visit-check-she-went. New `work` lexicon concept in all 9 lexicons plus CANON; `isBriefing`/`briefing` in registers.ts; check in `fromRest`; first idle chip. Tests: machine.test (Hindi) and languages.test (all 10). 199 pass.
- "Next-step guidance on alerts" already existed in every alert string, so no code was needed.
- Published a 10-step user journey map (what she does, sees and hears, what runs behind, who else is there). Every quoted app line was checked against a simulated run of the real flow.

### 2026-12-09: hackathon research and positioning
- PR #1 opened and merged into `main` on the fork (`8fa04a6`); context note pushed (`e6364c8`). GitHub shows no Vercel deployments or checks on the fork, so the live site's redeploy is unconfirmed.
- Started `npm run dev` on :3000 for side-by-side checks (Chrome; VS Code Simple Browser works without the mic). Headless screenshot confirmed the page renders.
- Researched the hackathon: first edition, so no past winners; the finale format and stated values are in the snapshot above.
- Found close competitors (Sakhi and others), so the idea alone won't win. **Decided:** compete on execution and proof; widen the pitch to the whole register burden; keep the demo antenatal (D21).
- Left at: notes updated; next is the real-ASHA call (Next, step 1).

### 2026-12-05 (later): playbook gap plan
- Gap analysis against the hackathon playbook: product engineering strong; pitch, business and Q&A material missing; one demo-breaking bug found.
- **Fixed:** a self-correction mid-sentence ("BP 150 by 95, nahi nahi, 140 by 90") kept the first value at high confidence in no-key mode. The later value now wins, shown amber (D19). 7 new tests.
- **Added:** turn timings in the pipeline panel and console; audio cues for mic open/close/saved (D20); a per-address rate limit on paid routes (D18); prompt caching and token-usage logging on `/api/extract` (D17, still under review).
- **Pitch:** `pitch/` folder (demo script, Q&A, business and impact with sources, Wispr template) and a 5-slide deck as a private artifact.
- Sources used for numbers: PIB (10.29 lakh ASHAs), NRHM norm (1 per 1,000), SRS 2024 (CBR 18.3), ElevenLabs prices via third-party summaries (confirm on elevenlabs.io), Claude prices from Anthropic's model table.
- Left at: all code checks pass; browser check, keyed measurement and the Wispr notes are the user's next steps.

### 2026-12-05
- Checked the whole folder: `npm ci`, tests (179 passing), `tsc`, lint and build are all clean. Smoke-tested `next start` with no keys: `/` returns 200, `/api/health` returns all false, `/api/extract` returns `key_not_set`.
- Created `decision.md` (D1 to D16, reconstructed from the code), `flow.md` and this file.
- `node_modules/` and `.next/` now exist locally (both gitignored).
- Left at: docs written, no code changes.

### 2026-11-29
- Main build committed (`7225eee`), live link and `.vercelignore` added (`c128fe7`), README updated to recommend keys (`eebd1ef`).

### 2026-11-27
- Project created from Create Next App (`4641428`).
