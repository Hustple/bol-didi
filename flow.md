# Flow

How data moves through Bol Didi, from voice to register. Update this when a step, file or API route changes.

Last checked against the code: 2026-12-05 (commit `eebd1ef` plus this session's uncommitted changes: mid-sentence corrections, turn timings, audio cues, rate limit, prompt caching).

## 1. The big picture

```
 ┌──────────── Browser (components/App.tsx) ─────────────────────────────┐
 │                                                                       │
 │  mic ─► listen()  ─► text ─► understand() ─► Heard ─► step() ─► Outcome│
 │        lib/voice/stt.ts      lib/extract/          lib/flow/          │
 │          │                   understand.ts         machine.ts         │
 │          │ hosted               │ hosted              │               │
 │          ▼                      ▼                     ├─► say[] ─► speakAll() ─► speaker
 │   POST /api/transcribe    POST /api/extract           │            lib/voice/tts.ts
 │                                                       │              │ hosted
 │                                                       │              ▼
 │                                                       │        POST /api/speak
 │                                                       └─► saved Visit ─► addVisit() ─► saveDb()
 │                                                                       │   localStorage "boldidi.v3"
 │                                                                       ▼
 │                                         dueList() · monthlyReport() · ANC register
 │                                         lib/data/registers.ts  (components/Registers.tsx)
 └───────────────────────────────────────────────────────────────────────┘
          │                    │                    │
          ▼                    ▼                    ▼
   ElevenLabs Scribe      Anthropic Claude     ElevenLabs TTS      (only with keys)
```

The server keeps no data. The `/api` routes forward requests to the providers so the keys stay on the server.

## 2. Startup

`components/App.tsx`, first `useEffect`:

1. `todayIso()` sets the date for this session. It is passed down everywhere and not read again.
2. In parallel:
   - `GET /api/health` returns `{stt, tts, llm}`: which keys are set (`lib/server/config.ts`).
   - `browserVoices()` finds which languages this browser can speak, waiting up to 1.5 s.
3. The language choice is restored from localStorage (`LANG_KEY`): `uiLang` for the screen and `voiceLang` for speaking and listening.
4. Settings are restored from `boldidi.settings` (quiet mode, text size). `loadDb(today)` loads the register from localStorage `boldidi.v3` (migrating `boldidi.v2`), or seeds 6 fictional women plus past visits.
5. A visit cut off by an interruption is restored from `boldidi.draft` if it is from today and under 3 hours old (state, last reply, what she said), with the `resumed` note. The draft is rewritten after every turn while a visit is in progress and removed once it is saved or dropped.
6. Learned words (`boldidi.words`), the women's check-ins (`boldidi.checkins`) and the settings' `sentAt` / `wellbeing` are loaded. A `storage` listener picks up check-ins saved by `/checkin` in another tab. In production a service worker (`public/sw.js`) keeps the app for offline use.
7. `createSpeaker()` decides whether replies use hosted or browser voice.

## 3. One turn, step by step

The `handle(text, mine)` loop in `App.tsx`. `mine` is a run number: if she taps the mic again, `run.current` changes and the old loop stops at its next check.

| # | Step | Code | Input → Output |
|---|---|---|---|
| 1 | **Listen** | `lib/voice/stt.ts` `listen(mode, {lang})` | audio → transcript string |
|   | browser mode | Web Speech API, locale e.g. `hi-IN` | |
|   | hosted mode | records audio → `POST /api/transcribe` (FormData `audio`, `lang`) → ElevenLabs `/v1/speech-to-text` with `scribe_v3` and `numbers_format=digits`. Max 8 MB, 20 s timeout. Upload time reported through `onTranscribed(ms)` | |
|   | audio cue | rising tone as the mic opens, falling tone once speech is captured (`lib/voice/cues.ts`). In the reply window the tone plays *before* the mic opens | |
|   | learned words | `applyLearned(text, learned)` (`lib/learn/words.ts`) puts her own learned meanings in first ("sunitha" → "sunita"); "You said" still shows what she said | text → text |
| 2 | **Understand** | `lib/extract/understand.ts` `understand(text, ctx)` | text → `Heard {text, intent, extraction, source}` |
|   | offline | no network: `useLlm` is false (rules only), hosted speech and voice are skipped | |
|   | a. rule parser always runs | `extractRules()` (`rules.ts`) + `detectIntent()` (`intent.ts`). Number fields go through `readNumbers()`; after a self-correction ("nahi nahi", "matlab", "sorry", "I mean"; `correctionEnd()`) the rest is read again and its value wins at confidence 0.6 (amber) | |
|   | b. non-Hindi words mapped first | `lib/extract/lexicon/<lang>.ts` → Hindi canon words | |
|   | c. name matched by sound | `matchPatient()` → `script.ts` sound key | |
|   | d. Claude, if `llm` key is set and the reply isn't a short yes/skip/cancel | `POST /api/extract` `{text, today, phase, pending, lang, patients}`. 9 s timeout. Effort `low`; the system prompt is cached; token usage logged as `[bol-didi] extract usage` | |
|   | e. both results merged | `reconcile(rules, llm)`: Claude wins; a numeric disagreement gets confidence 0.5, a rules-only field 0.6 | |
| 3 | **Decide** | `lib/flow/machine.ts` `step(state, heard, ctx)` | → `Outcome {state, say[], listen, saved?, newPatient?}` |
|   | learn | `learnFromTurn(before, after, text, missed)`: a name fixed from nobody to a known woman, or a short phrase that failed a question her next answer filled → `boldidi.words` | |
| 4 | **Save** (if `out.saved`) | `lib/data/store.ts` `addVisit()` → `saveDb()`, then the `saved` chime | adds the Visit to `visits`, updates the patient's `month` and `nextDue`, adds a new patient if the name was unknown |
| 5 | **Speak** | `lib/voice/tts.ts` `speakAll(lines[lang], lang)` | `spellout.ts` turns digits into words first |
|   | hosted mode | `POST /api/speak` `{text ≤600 chars, lang}` → ElevenLabs TTS → MP3 | |
|   | browser mode | `speechSynthesis` with an Indian voice; with no voice, the line is shown as text for 0.6 to 3.5 s | |
| 6 | **Reply window** | if `out.listen`: open tone, `listen()` + `autoStop({silenceMs:1400, waitMs:6000})` | her reply → back to step 2. Silence → idle |

**Turn timings.** `handle()` measures the transcription upload (hosted only), `understand()` and the time from the reply being ready to its first sound (`speakAll`'s `onStart`). They show under each step in the "How this is running" panel, with a Σ total and whether Claude was used, and are logged as `[bol-didi] turn ms`.

## 4. Conversation states (`lib/flow/machine.ts`)

```
          fields heard                     "yes"
  idle ─────────────────► confirming ───────────────► asking (each empty field, once)
   ▲  ▲                     │  ▲  "no, BP 140/90"      │   answer / "pata nahi" (→ pending)
   │  │ question → answer   │  └─ re-read changed ───┘   │
   │  │ (answerQuestion)    │                            ▼ all fields done + "yes"
   │  └── 2 misses → guided mode (asks name first)      saved ──► alerts spoken, Visit filed
   │                         │
   │        "radd karo" (cancel) mid-visit
   │                         ▼
   └──────────────── cancelling ── "no" → back to where she was (resume)
```

- **Fields:** `name, month, bp, weight, symptoms, ifa, nextVisit`. `name, month, bp, nextVisit` are required.
- **Field status:** `empty → heard` (confidence ≥ 0.7) or `unsure` (amber), then `confirmed` after a yes, or `pending` if she skipped it.
- **Impossible value:** dropped and asked again (`isPlausible` in `lib/rules/alerts.ts`).
- **Noise in a reply window:** the question repeats once, then the app waits.
- **On save:** `evaluateAlerts(values)` produces `Alert[]` as codes, and `pendingFields` lists any required fields she skipped. If her BP moved 10+/5+ since her last recorded visit, a trend line is said first (`trendLine`).
- **Commands before a visit (`lib/flow/commands.ts`):** when nothing but a name or a day was said, `runCommand` tries, in order: quiet mode ("chup"), closing a referral ("Pooja PHC gayi thi" → `Outcome.closed`, applied by `closeReferral` in the store), and the morning briefing. Questions go to `answerQuestion`.
- **`choosing` phase:** when two or more women match the name (`Extraction.nameChoices`), the app asks "Which Sunita…?" and `pickChoice` reads the answer (tola, husband, full name, ordinal). For a visit it then reads back the name with the other fields; for a referral it closes hers. One unclear answer repeats the question; a second carries on without the name.

## 5. Data shapes (`lib/types.ts`)

```
Heard        { text, intent: yes|no|skip|cancel|question|unclear,
               extraction: Extraction, source: "rules"|"llm+rules" }
Extraction   VisitValues + { notSymptoms?, confidence: {field: 0..1} }
VisitValues  { name, nameEn, patientId, month, bp:{sys,dia}, weight,
               symptoms: SymptomCode[], ifa: boolean, nextVisit: "yyyy-mm-dd" }
Visit        VisitValues + { id, patientId, date, createdAt, alerts: Alert[],
               pendingFields, transcript[] }
Alert        { code, level: urgent|refer|advise, bp?, signs? }
Patient      { id, name (Devanagari), nameEn, village, villageEn, month, nextDue }
Line         { text: {en, hi, bn, ...all 10}, tone? }   ← every spoken line is built in all languages at once
```

Stored in localStorage `boldidi.v3` as `Db { patients[], visits[], seededOn }`.

## 6. From one visit to three registers (`lib/data/registers.ts`)

All three views are computed from the same saved visits. Nothing is stored twice.

- **ANC register:** the visits themselves.
- **Due list:** `dueList()` shows each woman's next visit (from her latest visit, else the seeded `nextDue`), sorted soonest first, with negative days for overdue.
- **Monthly report:** `monthlyReport()` counts, for the current month, visits, women, high BP, referrals, IFA not taken, danger signs and incomplete visits.
- **Morning briefing:** `isBriefing()` + `briefing()`: in `fromRest`, a sentence with a "work/kaam" word and no visit fields speaks today's due list, the overdue list and women referred at their last visit. Checked before `answerQuestion`.
- **Spoken questions:** `answerQuestion()` answers "whose home tomorrow / today / day after" and "how many visits today".

## 7. Languages

- **Screen language** (`uiLang`) and **speaking language** (`voiceLang`) are separate.
- `lib/i18n/packs/<lang>.ts` holds every string. TypeScript fails the build if one is missing.
- `lib/flow/speech.ts` builds each `Line` in all 10 languages. The app speaks `line.text[voiceLang]` and shows `line.text[uiLang]`.
- In hosted STT, Hindi and English are auto-detected because speech is often mixed. Other languages send their own language code.

## 8. API routes

| Route | Method | Needs | Calls | Returns without key |
|---|---|---|---|---|
| `/api/health` | GET | none | none | `{stt,tts,llm}` booleans |
| `/api/transcribe` | POST | `ELEVENLABS_API_KEY` | ElevenLabs STT | `key_not_set` |
| `/api/extract` | POST | `ANTHROPIC_API_KEY` | Claude with a zod structured output (`Reading` schema) | `key_not_set` |
| `/api/speak` | POST | `ELEVENLABS_API_KEY` | ElevenLabs TTS (flash for en/hi/ta, v3 for the others) | `key_not_set` |

`transcribe`, `extract` and `speak` are rate-limited per address: 60 a minute per route by default (`RATE_LIMIT_PER_MINUTE`, `lib/server/ratelimit.ts`). Over it they answer 429, and the client falls back to the browser engines and the rule parser.

## 9. Tests and what they cover

`npm test` runs 188 tests in 5 files (passing as of 2026-12-05):
- `lib/extract/extract.test.ts`: the parser, numbers and dates
- `lib/flow/machine.test.ts`: the conversation branches
- `lib/i18n/languages.test.ts`: a full visit in each of the 10 languages, with no keys
- `lib/voice/spellout.test.ts`: numbers spoken as words
- `lib/server/ratelimit.test.ts`: the per-address limit

Not covered by tests: `components/App.tsx` (mic, speaker, hands-free loop), the API routes, and real provider responses.
