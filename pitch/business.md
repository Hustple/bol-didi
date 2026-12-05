# Business model and impact

For investor and NHM-minded judges. Every figure has a source or is marked as an assumption. Don't say a number on stage that isn't on this page.

## Who uses it, who pays

| | |
|---|---|
| **User** | The ASHA: a community health worker, paid through incentives, often with limited time for paperwork. She never pays. |
| **Payer** | The state health department / National Health Mission (B2G), which already funds ASHA tools, training and reporting. |
| **Pilot funding** | CSR and NGO grants for a district pilot before a state contract. |

We avoid the mass-market B2C trap: no ASHA is asked for ₹299 a month.

## Pricing hypothesis

A per-ASHA, per-year licence paid by the state. **This is a hypothesis to test with a state, not a quote.**

- Hosted running cost: roughly **₹170 to ₹600 per ASHA per year** for antenatal visits (see the unit cost below). Browser mode costs nothing per visit.
- A licence of about **₹1,000 per ASHA per year** would cover the hosted cost with a margin, and it is under 3% of the ASHA's fixed annual incentive of ₹42,000 (₹3,500 a month, revised in 2025 per a Lok Sabha reply reported by [Onmanorama](https://www.onmanorama.com/news/kerala/2025/07/25/asha-worker-incentive-increase-centre-health-ministry.html); confirm against the reply itself).
- One large state with 1 lakh ASHAs at that price is about ₹10 crore a year.

## Distribution: low CAC

ASHAs are not reached through app stores. They are reached through the system they already report to:

1. **The supervision chain.** ASHA facilitator → ANM → block and district. One state order puts the app in front of every ASHA through existing monthly meetings and training.
2. **Training days.** ASHAs already attend regular training. Onboarding is one session: hold the button and say a visit.
3. **No literacy or typing barrier.** Voice in her own language. Ten languages today.

## Bottom-up impact

| Input | Value | Source |
|---|---|---|
| ASHAs in India | about **10.29 lakh** | [PIB, 25 Jan 2025](https://pib.gov.in/PressReleasePage.aspx?PRID=2096075) |
| Population per ASHA | **1 per 1,000** (the NRHM norm; states may relax it) | [Lok Sabha reply](https://eparlib.nic.in/bitstream/123456789/599279/1/102246.pdf) |
| Crude birth rate | **18.3 per 1,000** (2024) | SRS Statistical Report 2024, via [Vision IAS summary](https://visionias.in/current-affairs/monthly-magazine/2026-06-30/society/sample-registration-system-srs-statistical-report-2024); confirm against the ORGI report |
| Antenatal visits per pregnancy (ASHA) | **at least 3** | [Delhi SHM ASHA facilitator handbook](https://dshm.delhi.gov.in/(S(02fjcnuqfzb3zpejjjtmghjn))/pdf%5CASHA_Material%5CTrainingMaterialforTrainers%5CHandbook%20for%20ASHA%20Facilitators%20.pdf) |

**The maths:**
- 1,000 people × 18.3 / 1,000 ≈ **18 pregnancies per ASHA per year** (an approximation: births stand in for pregnancies).
- 18 × 3 ≈ **55 antenatal visit records per ASHA per year**, each kept in the ANC register and reflected in the due list and monthly report.
- Across 10.29 lakh ASHAs: about **5.6 crore antenatal visit records a year**.

**Time saved: an assumption to validate in a pilot.** There is no published figure for how long an ASHA spends recording one visit. For comparison, a South Indian time-and-motion study found documentation takes about 16% of ANMs' time ([Springer, HRH 2020](https://link.springer.com/article/10.1186/s12960-020-00546-z)), and a 2025 study documents the usability problems of the paper ASHA diary ([IDEAS/RePEc](https://ideas.repec.org/a/eee/socmed/v382y2025ics0277953625007014.html)).
- *If* recording and copying one visit takes 10 minutes and a spoken visit takes 2, that is 8 minutes × 55 ≈ **7 hours per ASHA per year** on antenatal records alone, or about **75 lakh hours** across all ASHAs.
- Say it as a range and as an assumption. The pilot should measure it.

**The bigger value is safety, and we don't put a number on it.** High BP with danger signs is flagged at the doorstep by a fixed rule, read aloud, and filed into the referral count. We claim the mechanism, not lives saved.

## Unit cost per visit (hosted mode)

A spoken antenatal visit is about 6 utterances (≈ 60 s of her audio), about 4 Claude calls (short "haan" / "pata nahi" replies skip the model), and about 700 characters of spoken replies.

| Step | Price | Per visit |
|---|---|---|
| Speech to text (ElevenLabs Scribe, batch) | ~$0.20–0.22 per hour of audio (third-party summaries: [Cartesia](https://www.cartesia.ai/learn/elevenlabs-pricing), [Wireflow](https://www.wireflow.ai/blog/elevenlabs-api-pricing); confirm on [ElevenLabs pricing](https://elevenlabs.io/pricing/api)) | ~$0.004 |
| Understanding: Claude Haiku 5.5 | $0.10 in / $0.50 out per million tokens | ~$0.002 |
| Understanding: Claude Opus 5.5 (the current default) | $4 in / $20 out per million tokens; cached prompt reads $0.20 | ~$0.06 |
| Text to speech, Flash (English, Hindi, Tamil) | $0.04 per 1,000 characters | ~$0.03 |
| Text to speech, Eleven v3 (other 7 languages) | $0.08 per 1,000 characters | ~$0.06 |

**Total: about $0.035 per visit with Haiku and Flash, up to about $0.12 with Opus and v3.** At an assumed ₹88 per dollar, that is about **₹3 to ₹11 per visit**. At 55 visits a year, about **₹170 to ₹600 per ASHA per year**.

The Claude token counts are estimates (an ~830-token system prompt, ~150 tokens per message, ~650 output tokens including low-effort thinking). The extract route now logs real usage per call: replace these estimates after one keyed run.

**How the margin improves at scale:**
- **Route to Haiku 5.5.** It cuts the model cost by about 30×. The rule parser already cross-checks every number, so a smaller model is low-risk here (to be confirmed by measurement; see decision D17 in `decision.md`).
- **Cache the prompt.** It is now cached, so repeat turns pay a tenth of the input price for it.
- **Pre-generate fixed phrases.** The questions ("What is her weight?") are the same every time in each language. Generating them once removes most of the TTS cost.
- **Browser mode where the device allows it.** Chrome speech recognition and an on-device voice cost nothing per visit.
- **BHASHINI** (the government's Indian-language speech platform) as a speech provider for a state deployment.
