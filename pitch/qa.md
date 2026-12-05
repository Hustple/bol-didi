# Q&A: 30-second answers

For whoever takes questions. Each answer is about 30 seconds spoken. Fill in the **[measure]** gaps after one hosted run (the timings are in the app's "How this is running" panel and the browser console; Claude token usage is in the server logs).

---

## Latency: "What is your end-to-end response time?"

> "A turn is three steps: transcription, understanding, then the first sound of the reply. In hosted mode the last measured turn was **[measure: Σ ms]**: Scribe **[measure]**, Claude **[measure]**, first audio **[measure]**. The panel in the app shows it live. We cut it four ways. Short replies like 'haan' never go to the model. The model runs at low effort with a cached prompt. English, Hindi and Tamil use ElevenLabs Flash. And if the model takes more than 9 seconds, the rule parser's answer is used, so she is never left waiting."

**Know the detail:**
- Mic closes after 1.4 s of silence in the reply window (`App.tsx`). That wait is hers, not ours.
- Claude timeout: 9 s on the client (`lib/extract/understand.ts`), then the rule parser's answer stands.
- TTS clips are fetched whole, not streamed. **Next lever:** stream the first clip, and pre-generate the fixed questions.
- Model: `claude-opus-5-5` by default; `ANTHROPIC_MODEL=claude-haiku-5-5` is the faster, cheaper switch (D17 in `decision.md`).

## Unit economics: "What does one interaction cost?"

> "About 3 to 11 rupees for a whole spoken visit in hosted mode, and nothing in browser mode. The biggest part is the spoken replies, not the AI. At 55 antenatal visits a year that is 170 to 600 rupees per ASHA per year. Margins improve with a smaller model, which the rule parser makes safe, with the cached prompt, and by pre-generating the fixed questions instead of synthesising them every time."

Breakdown with sources: [business.md → Unit cost per visit](business.md#unit-cost-per-visit-hosted-mode).

## Edge cases: "Accents, background noise, hallucinations?"

> "We assume the speech will be misheard, and design for it. Every entry is read back in her language before it is saved. An impossible value, like a BP of 15, is asked again instead of saved. When Claude and our rule parser disagree on a number, the field turns amber and she settles it. Background voices can't change a record: in a reply window only a yes, a no or a correction counts. And the referral decision is never the model's: it's a fixed threshold in code."

**Know the detail:**
- Plausibility ranges: `lib/rules/alerts.ts` (`isPlausible`).
- Two readers, disagreement → confidence 0.5 → amber: `reconcile()` in `lib/extract/understand.ts`.
- Mid-sentence correction ("nahi nahi", "matlab", "sorry", "I mean"): the later value wins and shows amber: `correctionEnd()` in `lib/extract/rules.ts`.
- Two unclear attempts → guided mode, one question at a time.
- Accents: Scribe is told the language for everything except Hindi and English, which are auto-detected because they are mixed. Names in other scripts are matched by sound (`lib/extract/script.ts`).

## Defensibility: "Why can't a ChatGPT voice wrapper do this?"

> "A wrapper gives you a transcript. This gives you a filed register. Four things it doesn't have: the register formats and the due list, so she records once and it files everywhere; referral rules that are fixed and auditable, not a model's opinion; read-back with one-field correction, because a misheard BP is the failure that matters; and Indian-language detail like matching 'சுனிதா' to Sunita and saying 150 as 'एक सौ पचास' instead of 'one fifty'. And it still works with no AI at all, from a word list in ten languages."

## Other likely questions

**"Is this clinically validated?"**
> "No. The thresholds are illustrative and written as rules in one file so a programme can replace them with its own protocol. That's deliberate: the rule is auditable."

**"What about patient data and privacy?"**
> "Today the register lives only in the browser's storage, and the five women are fictional. In hosted mode the audio and transcript go to ElevenLabs and Anthropic, which needs consent and a data agreement before real use. A state deployment would use providers under its own agreement, for example BHASHINI for speech."

**"Offline?"**
> "Browser mode needs no keys, but Chrome's recognition still needs a connection. Offline queueing is next on the roadmap."

**"What did you mock?"**
> "No government system is called. The registers mirror the paper formats on screen, and nothing is submitted anywhere. The patients are fictional. The voice and the AI are real."

**"Why ASHAs and antenatal visits?"**
> "One persona, one flow, done properly. Newborn and immunisation visits use the same pipeline and are next."
