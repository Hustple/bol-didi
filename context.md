# Context

A running save point. Update it often: after each meaningful step, before a long task, and whenever a session is getting long. The next session (yours or an agent's) should be able to read only this file and carry on.

**Rule:** Keep "Now" and "Next" short and current. Move finished items into the Log. Put each entry's newest information at the top.

Related files: [decision.md](decision.md) (why things are the way they are) · [flow.md](flow.md) (how data moves) · [README.md](README.md) (how to run).

---

## Now

_What is being worked on right now. One to three lines._

- 2026-12-06: playbook gap work merged to `main` via PR #1 (https://github.com/Hustple/bol-didi/pull/1, merge commit `8fa04a6`). Whether Vercel redeployed the live site is not confirmed. Not yet checked by hand in Chrome.

## Next

_The next concrete steps, in order._

1. **Try it in Chrome** (`npm run dev`, no keys): type "Sunita Devi, saatva mahina, BP 150 by 95, nahi nahi, 140 by 90" → the card should show 140/90 in amber. Check the tones play and the timings show in "How this is running".
2. **One hosted run with keys** (`.env`): note the Σ ms per turn and the `[bol-didi] extract usage` log lines. Fill the **[measure]** gaps in `pitch/qa.md`, then decide D17 (Opus or Haiku).
3. **Fill in `pitch/wispr.md`** (your own Flow usage and 1–2 observations; only you can write this).
4. Record a backup screen video of the demo (`pitch/demo-script.md` checklist).
5. **Check Vercel:** in the dashboard, is there a new production deploy from `main`? GitHub shows no Vercel deployments or checks on this fork, so the project may be linked elsewhere. If not, redeploy, or connect the project to `Hustple/bol-didi` with `main` as the production branch.
6. Optional (P2): romanized Tamil/Kannada words in `lib/extract/lexicon/ta.ts` and `kn.ts`.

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
- Browser voice mode needs **Chrome** and a network connection. Firefox has no speech recognition.

---

## Log

_Newest first. One entry per session or milestone: date, what was done, what was learned, where it was left._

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
