# Product plan: making Bol Didi part of her day

For the team. The goal is that an ASHA opens Bol Didi every working day because it pays her, saves her time and backs her up. Two kinds of data follow from that: complete visit records for analysis (owned by the state), and voice data for training (only with her opt-in consent, and paid).

**Success means she finishes faster and earns more, not that she spends longer in the app.** We measure time saved and money earned, never screen time.

Facts about her day marked *(verify)* are general knowledge about the ASHA programme, and practice varies by state. Check them on the first ASHA calls.

---

## 1. Who she is

- A woman from the village, chosen to serve about 1,000 people. Officially part-time, in practice often much more.
- Paid a fixed ₹3,500 a month by the Centre (2025), plus state top-ups, plus **per-task incentives**: antenatal visits, institutional deliveries, immunisation, surveys. Incentives are paid after the ANM verifies them, often late. She has lost money to rejected or failed digital entries.
- Phone: usually a low-end Android, sometimes shared with family. Data allowance ₹100–200 a month where given, and it runs out. WhatsApp is the app she opens most.
- Supervised by an ASHA facilitator and the ANM *(verify: ratios differ by state)*. A monthly meeting at the PHC is where work is checked and claims are made.
- She already juggles several government apps and resents surveillance: selfie attendance, location checks, repeated logins.

## 2. Her day, and where Bol Didi fits

| Time | What she does *(verify)* | What she feels | What Bol Didi does |
|---|---|---|---|
| **5–8 am** | Cooks, gets the children ready, housework. Checks WhatsApp: instructions from the ANM or facilitator group, a call about labour pains overnight | Rushed. Work arrives as scattered messages | **Morning briefing, at the time she picks:** one voice message, *"Today: Sunita due. Pooja referred yesterday, check she went. 2 entries to complete before the meeting."* No app to open: a notification she can play (later, a WhatsApp voice note) |
| **8–9 am** | Plans the day from memory and her diary. Women or neighbours call: "I think I'm pregnant", "her BP was high" | Unsure what she's forgetting | **"Add to my list" by voice:** *"Kamla Tola 2 mein nayi pregnancy"* creates a woman and a visit due today. Work that reached her by phone or word of mouth gets recorded at once |
| **9 am–1 pm** | Home visits, surveys, campaign tasks | Alone with danger signs. Family listening. Mixed-up names | **The visit:** one sentence, read-back, one-field correction (built). **Quiet mode** when the family is listening. **"Which Sunita?"** asked back by husband or tola. **Trend versus last visit.** **Urgent backup:** on a danger sign, one tap tells the ANM; she hears *"ANM didi has been told."* |
| **Between visits** | Walking, waiting | Idle minutes | **One-minute voice practice** (opt-in, paid): reads a scripted visit for a fictional woman in her own dialect. Earns money; trains the engine on how her village speaks |
| **1–5 pm** | Housework, Anganwadi, Village Health and Nutrition Day *(verify: monthly)* | Paperwork backlog | Nothing to copy: one spoken visit already filled the ANC register, the due list and the monthly report |
| **Evening** | Copies the day into the diary and apps; reports to the ANM on WhatsApp | Tired; this is unpaid double work | **Evening summary she can forward:** *"Today: 3 visits, 1 referral, ₹X earned."* One tap shares it to the ANM group. Replaces her manual report |
| **Night** | Delivery calls; may go with the woman to hospital | Stress, no record of it | **"Log it later" voice note:** *"Raat ko Sunita ko hospital le gayi"*, kept as an unconfirmed entry to complete in the morning (counts toward the delivery incentive record) |
| **Monthly** | Meeting at the PHC; submits claims; waits for payment | Fear of being scolded; payment uncertain | **Meeting-ready check** two days before. **Claim sheet** generated from her visits. **"Was I paid?"** tracker: she ticks what arrived and sees what's still owed |

## 3. Why she comes back every day: four reasons that are real value

1. **Money: the incentive meter.** Every saved visit shows what it counts toward: *"This counts toward your antenatal visit incentive."* A monthly view: earned, claimed, paid, still owed. Rates differ by state, so they're configured per state, never hard-coded. *This is the strongest reason she'll use it daily.*
2. **Time: nothing done twice.** One spoken visit fills every register; the monthly report and the claim sheet compile themselves; the evening summary replaces her WhatsApp report.
3. **Backup: never alone with a danger case.** Urgent alerts reach the ANM; referrals get followed up through the morning briefing; closing a referral is one sentence: *"Pooja PHC gayi thi."*
4. **Recognition, never shaming.** Her ANM sees her work as it happens. A monthly positive message: *"You followed up every referral this month."* No public rankings and no pressure in front of others.

The daily loop: **a cue** (her morning briefing at her chosen time) → **an action** (speak one visit) → **a reward** (the meter rises, the record is done, the ANM sees it) → **an investment** (her registers and history live here, and Didi understands her accent better each week).

## 4. The data, and how we get it fairly

### Visit records (for analysis)
- Owned by the state; we process them under contract (DPDP Act). They feed the dashboard, outcome verification and, with permission, research (see `business.md`, data streams D1–D6).
- The habit loop above is how they become complete: today's paper registers are late and partial.

### Voice data (for training)
Three sources, from safest to most sensitive:

| Source | What it is | Consent | Pay |
|---|---|---|---|
| **1. Scripted practice clips** (the main one) | She reads short scripted visits about **fictional** women in her own dialect, in idle minutes. No patient data at all, so **we own it** | Opt-in "Voice Seva" sign-up, separate from the app's terms, explained by voice in her language; she can stop and delete at any time | Per validated minute. Benchmark: ₹750–1,250 per recorded hour for scripted Indian speech collection, about ₹12–20 a minute |
| **2. Her corrections** | When she says "nahi, BP 140", the text before and after is a labelled example of a mistake and its fix | Covered by the state contract clause "we own improvements to the software"; text only, no audio | No extra pay; it improves her own accuracy |
| **3. Audio of real visits** | Recordings of her actual visit sentences | **Not by default.** Needs her opt-in **and** the woman's consent, plus removing names and readings and a legal review. Phase 3 at the earliest, if ever | Paid as in 1 |

What she sees: *"Didi understood you 93% of the time this week, up from 85%."* Her practice clips visibly make the app better for her. That's an honest reason to contribute.

### What we never do
- No hidden recording, no audio stored without opt-in, no consent buried in the terms.
- No GPS tracking of her, no attendance selfies, no daily logins, no required fields that block saving.
- No streak penalties, no guilt notifications, nothing at night unless she asks.
- No sharing her recordings or performance with anyone without her agreement.
- Her paid voice work never becomes a condition of using the app.

## 5. What to measure

| Her side | Our side |
|---|---|
| Minutes per visit recorded (target: under 2) | Share of working days she uses it (weekly active ASHAs ÷ enrolled) |
| Claims accepted on first submission | Share of her register recorded in the app versus on paper |
| Incentives paid on time | Records complete at save time |
| Referrals she confirmed were followed up | Voice Seva opt-in rate; validated minutes a month |
| Extra money earned from Voice Seva | Correction rate falling over time (the engine learning) |

**Example voice yield (all assumptions):** in a 1,500-ASHA pilot, if 30% opt in and each records 20 minutes a week: 450 × 20 × 4 ≈ **600 hours a month**, at a pay cost of about ₹6 lakh a month (at ₹1,000 an hour). Six months gives about 3,600 hours: far more than the 1,000 hours the business model assumes.

## 6. Build order

| Phase | When | Build |
|---|---|---|
| **Finale** | Before 13 Dec | Morning briefing (done). Trend versus last visit. Close a referral by voice. Quiet mode. "Which Sunita?". **Mock-up only:** the incentive meter and the Voice Seva consent screen, to show the plan |
| **Pilot** | First 3 months | Incentive meter with state rates. Evening summary to share. Meeting-ready check and claim sheet. Urgent backup to the ANM. "Add to my list" by voice. Voice Seva scripted clips with consent and payment |
| **Scale** | 6–12 months | WhatsApp channel (voice notes in, read-back out; works on a patchy network). Newborn and immunisation visits. "Was I paid?" tracker. Due date from the last period |
| **Later** | Only if consent holds | Real-visit audio with dual consent and redaction |

## 7. Ask her first

Before building the pilot list, five questions for the first ASHA calls:

1. Walk me through yesterday, from when you woke up.
2. How do you hear about a new pregnancy, and how do you get your tasks?
3. What makes you lose incentive money, and how long does payment take?
4. Is it a problem if the phone speaks in front of the family?
5. If you were paid to record short practice sentences in your own words, would you? How much would make it worth it?

Her answers reorder this plan. Quote them on stage.
