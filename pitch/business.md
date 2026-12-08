# Business model and impact

For investor and NHM-minded judges. Every figure has a source or is marked as an assumption. Don't say a number on stage that isn't on this page.

## Who uses it, who pays

| | |
|---|---|
| **User** | The ASHA: a community health worker, paid through incentives, often with limited time for paperwork. She never pays. |
| **Payer** | The state health department / National Health Mission (B2G), which already funds ASHA tools, training and reporting. |
| **Pilot funding** | CSR and NGO grants for a district pilot before a state contract. |

We avoid the mass-market B2C trap: no ASHA is asked for ₹299 a month.

## Pricing: what the buyer already spends, and what we can charge

**The price is set against what states already spend on ASHA paperwork and phones.** It is still a hypothesis to test in a pilot.

### What the system already pays per worker (the anchors)

| Benchmark | Amount | Source |
|---|---|---|
| ASHA fixed monthly incentive (Centre) | **₹3,500 a month** (₹42,000 a year), raised from ₹2,000 in 2025. States add their own top-ups (e.g. Delhi ₹6,000; West Bengal ₹11,250 honorarium) | Lok Sabha reply via [Onmanorama](https://www.onmanorama.com/news/kerala/2025/07/25/asha-worker-incentive-increase-centre-health-ministry.html); [ThePrint (Delhi)](https://theprint.in/india/delhi-govt-doubles-monthly-incentive-for-asha-workers-to-rs-6000/3043646/); [LatestLY (WB)](https://www.latestly.com/agency-news/india-news-west-bengal-government-hikes-monthly-honorarium-of-asha-workers-to-rs-11250-from-aug-1-7510173.html/amp) |
| Maharashtra: paid to ASHAs **just for data entry** into ASHA software | **₹250 a month** (₹50 a day × 5 days) | [Maharashtra Public Health Dept](https://phd.maharashtra.gov.in/en/scheme/accredited-social-health-activist-asha/) |
| ASHA mobile data allowance, where states give one | **about ₹100–200 a month**, and it often runs out | [IT for Change study](https://itforchange.net/sites/default/files/2732/Women_in_Healthcare_ASHA_Workers_and_the_Contradiction_of_Digital.pdf); [New Lines](https://newlinesmag.com/reportage/indias-digital-health-push-is-overworking-its-front-line-women/) |
| Anganwadi workers: smartphone for the POSHAN Tracker app | **₹10,000 + GST per phone** (Centre, cost-shared) | [The Wire](https://m.thewire.in/article/labour/anganwadi-worker-protest-maharashtra-poshan-tracker) |
| Anganwadi workers: performance incentive that covers entering data in POSHAN Tracker | **₹500 a month** | [PIB](https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2292321&reg=48&lang=2) |
| Global frontline-worker software (CommCare, Dimagi) | **$2 per extra user per month** (≈ ₹175) on paid plans; government rates negotiated | [CommCare pricing](https://commcare.dimagi.com/pricing/) |
| National Health Mission budget, FY 2025-26 | ₹39,435 crore (Union BE); states spent only 62% of approved funds in FY 2024-25 | [NHM Budget Insights, Accountability Initiative](https://resgov.org/contents/reports/131_National%20Health%20Mission%20Budget%20Insights.pdf) |

What this tells us:
- **The ASHA can't pay.** Her data allowance doesn't even cover the apps she already has. She pays nothing, ever.
- **States already pay for digital paperwork,** in data-entry stipends (₹250 a month in Maharashtra), data allowances and phones. Our price has to be a small fraction of that, not a new line item the size of it.
- **Global software for this costs about ₹175 per user per month at list price.** A state tender will push well below that.

### The price

**₹25 per ASHA per month (₹300 a year), paid by the state. The ASHA pays nothing.**

- It's **about 0.7%** of her Centre incentive, and **one-tenth** of what Maharashtra already pays her each month for data entry alone.
- If it saves her **just one of the five data-entry days** Maharashtra pays for (₹50 a day), that's ₹600 a year saved against a ₹300 cost: the state's money doubles.
- It's **about 7× cheaper** than CommCare's list price per user.
- For a state with 1 lakh ASHAs, that's **₹3 crore a year**: under 0.1% of the national NHM budget, and small enough to fit inside an existing ASHA or IT line in the state's NHM plan.
- The district dashboard is **included**, not sold separately. Officials seeing referrals is what makes the state buy, so we don't put a second price on it.

**Can we afford to charge that? Only on the cheaper stack.** At ₹300 a year, today's default (Opus plus premium voices, ₹170–600 a year) can lose money. Before scale, the hosted cost has to come down to about ₹10–70 per ASHA per year:

| Per visit | Today (default) | Optimised |
|---|---|---|
| Speech to text | ElevenLabs, ~₹0.35 | ~₹0.35, or **₹0 via BHASHINI** (government platform) or browser mode |
| Understanding | Opus 5.5, ~₹5 | **Haiku 5.5, ~₹0.18** (the rule parser cross-checks every number) |
| Spoken replies | All generated, ₹2.6–5.3 | Fixed questions **pre-recorded once** per language; only the read-back is generated, ~₹0.7 |
| **Total per visit** | **₹3–11** | **≈ ₹0.2–1.3** |
| **Per ASHA per year (55 visits)** | **₹170–600** | **≈ ₹10–70** |

That leaves a gross margin of roughly **75–95%** at ₹300. Support and field staff come out of it.

### Revenue streams

| # | Stream | Who pays | Price (hypothesis) | When |
|---|---|---|---|---|
| 1 | **Funded district pilot** | CSR budget, NGO or foundation | **About ₹5 lakh** for 6 months, 1,500 ASHAs: ₹2.25 lakh licence (₹25 × 1,500 × 6) + one field coordinator (~₹1.5 lakh) + travel and a measured before/after report (~₹1.25 lakh). Training runs inside the ASHAs' existing monthly meetings | Year 1 |
| 2 | **State licence** (the core) | State health department / NHM | **₹25 per ASHA per month**, dashboard included | Year 2+ |
| 3 | **Outcome-linked option** | State or foundation | **₹20 base + up to ₹5** per ASHA per month when record completeness is ≥90% and referral follow-up is confirmed (the morning briefing's "check she went" produces the proof) | Once pilot data exists |
| 4 | **More workers on the same engine** | ANMs, Anganwadi workers, NGO field staff | Same per-worker price; new visit types are new fields, rules and words, not a new product | Year 2–3 |
| 5 | **Research contracts** | ICMR, universities, foundations | Grant-funded projects on anonymised, aggregated data, only with the state's permission and an ethics approval | Opportunistic |

### What it adds up to (all assumptions)

| Scale | Workers | Revenue a year at ₹300 | Hosting (optimised) |
|---|---|---|---|
| One pilot district | 1,500 | ≈ ₹4.5 lakh | ≈ ₹0.2–1 lakh |
| One large state | 1 lakh | **≈ ₹3 crore** | ≈ ₹10–70 lakh |
| All ASHAs in India | 10.29 lakh | ≈ ₹31 crore | ≈ ₹1.5–7 crore |

ASHAs alone are a modest business. **The bigger prize is the same engine for other frontline workers**, such as Anganwadi workers and ANMs, at the same price per worker.

### Data streams: how the data earns, without selling it

The records belong to the state. Under India's data protection law (the DPDP Act, 2023) we would be the state's *data processor*: we use the data only for what the contract says. Check the specifics with a lawyer before any contract.

**What each visit produces:** name, month of pregnancy, BP, weight, symptoms, iron tablets, next visit date, danger alerts, and the text transcript of what she said. The app doesn't store audio today.

| # | Data stream | What data | Who pays | How it's charged | Condition | When |
|---|---|---|---|---|---|---|
| D1 | **District and block dashboard** | Live counts from saved visits: high-BP cases, referrals and follow-ups, overdue visits, ASHAs who need support | State | **Included in the ₹25 licence.** It's why the state buys | The state's own data, shown to its own officials | From the pilot |
| D2 | **Outcome verification** | Record completeness and confirmed referral follow-ups (the morning briefing's "check she went") | State or foundation | **Up to ₹5 per ASHA per month** on top of a ₹20 base, paid only when targets are met | Targets agreed in the contract | After pilot data exists |
| D3 | **Programme monitoring reports** | Anonymised, aggregated indicators for one programme's districts (visits done, high-risk cases found, referral follow-up rate) | NGOs and foundations running maternal-health programmes, out of their monitoring budgets | Per programme, per report cycle. Not priced yet | The state's approval; aggregated only, no individual records | Year 1–2; pilot funders are the first customers |
| D4 | **Sync to government systems** | Completed visit records pushed into the state's existing reporting systems (such as the RCH portal), so nothing is entered twice | State | One-time integration fee per state. Not priced yet | The state's own systems and data | With a state contract |
| D5 | **Research access** | Anonymised, aggregated datasets (e.g. where high-BP pregnancies cluster, which blocks miss follow-ups) | ICMR, universities, foundations | Grant-funded, per study | Data-sharing agreement with the state, plus an ethics approval | Opportunistic |
| D6 | **Indian-language health speech data** | ASHAs' voice clips of health talk in 10 languages, with patients' names and readings removed | Speech-AI builders; BHASHINI | Licensed per dataset. Not priced | **Opt-in audio capture (not built), separate explicit consent from each ASHA,** legal review. Consider sharing revenue with ASHAs | Year 3+, only if the consent model holds |

**Never:** selling identifiable records, ads, pharma or infant-formula targeting (formula promotion is restricted by the Infant Milk Substitutes Act), or credit and insurance scoring of patients.

On stage: *"We don't sell data. We sell what the data lets the state do: catch high-risk pregnancies early and prove they were followed up."*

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
