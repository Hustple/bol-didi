# Demo script: 90-second core

For the presenter. Five beats. Spend about 70% of the slot on the live demo, not the slides.

Before going on stage, run the checklist at the bottom.

---

## Beat 1. The problem (10 s, slide 1)

> "This is Sunita's ASHA didi. She is one of about 10.3 lakh ASHAs in India. After every home visit to a pregnant woman, she writes the same details by hand into several registers, in a language and a format that were not designed for her."

Keep to one person. Don't open with market size.

## Beat 2. The status quo (10 s, slide 2)

> "Today that means pen, paper and copying. A BP written down wrong, or never written down at all, is the one number that should have sent this woman to hospital."

## Beat 3. The trigger: live demo (50 s)

Switch to the app. Screen language: English (so judges can read it). **Speak in: Hindi** (or English if the room is noisy).

| Say (hold the mic) | What the room sees and hears |
|---|---|
| **"Sunita Devi, saatva mahina, BP 150 by 95, nahi nahi, 140 by 90, pairon mein sujan, iron ki goli nahi le rahi."** | Mic tone. Live transcript. The card fills in: **BP 140/90 in amber**, because she corrected herself. The app reads it back in Hindi: *"…बी पी एक सौ चालीस बटा नब्बे… सही है?"* |
| **"Haan."** | It asks for the one required field she left out: the next check-up date. |
| **"Agle mangalvar."** | It reads the date back. |
| **"Haan."** | Chime. **Red banner: urgent referral, high BP with swelling.** The visit appears in the ANC register, the due list and the monthly report. |
| **"Kal kiske ghar jaana hai?"** | It answers from the register: who is due tomorrow. |

> What to say while it works, briefly: "She just corrected herself mid-sentence and it took the correction. Every number is read back in her language before it is saved."

**Optional extra 20 s, if time allows (it remembers):**

| Say | What the room sees and hears |
|---|---|
| **"Pooja Yadav, aathva mahina, BP 152 by 96"**, then **"haan"** and **"pata nahi"** to the questions | On save: *"Her BP has gone up from 142 over 92 on …"*, with "was 142/92" under the BP on the card. |
| **"Pooja PHC gayi thi"** | *"Noted. Pooja Yadav's referral is followed up."* The register tag turns green, the monthly report counts it, and tomorrow's briefing stops reminding her. |
| **"Sunita, BP 120 by 80"** | *"Which Sunita: Ramesh's wife in Tola 2, or Suresh's wife in Tola 1?"* Answer **"Tola 1"**. |

> Line: "It remembers her, it never confuses two Sunitas, and it makes sure the referred woman reached the PHC." If the room is noisy or the family-privacy point comes up, tap **Quiet**: replies go to the screen, no sound.

## Beat 4. The aha moment (10 s)

Point at the amber BP and the red banner:

> "Two things a generic voice assistant does not do. It took her correction in the middle of a sentence, and it showed it in amber until she confirmed it. And the referral did not come from the AI: it is a fixed clinical rule in code. The model only listens. It never decides whether a woman is in danger."

## Beat 5. Bottom-up impact (10 s, slide 3)

> "Ten lakh ASHAs. About 18 pregnancies a year each, at least three antenatal visits for each one: roughly 55 antenatal records per ASHA per year, each copied into several formats. Hosted, a spoken visit costs us about 3 to 11 rupees, and nothing in browser mode. The user is the ASHA; the payer is the state health mission."

Numbers and sources: [business.md](business.md).

---

## Optional beats (D26), 10 s each

- **Airplane mode.** Run the production build (`npm run build && npm start`), open it once online, then switch the phone to airplane mode and record a visit: "No network. It still listens, still checks the BP, still files it."
- **Didi learns your words.** Type "Sunitha Devi, saatva mahina, BP 150 by 95", then "nahi, Sunita Devi": the green "Learned" note. Next visit, "Sunitha" is understood straight away.
- **The woman's check-in.** Due list → "Phone check-in (demo)" opens her call in a new tab; press 2, 1, 2, 2, 2, 2 (headache). Back in the app, "aaj ka kaam batao" starts with her.
- **The ANM page.** Registers → "Register page for the ANM" → Send to ANM.

## If something breaks

| Problem | Do this |
|---|---|
| Mic not picking up / room too loud | Use the **"Try without a mic"** chips. They go through the same pipeline. For the correction line, type it into the box under the chips. |
| Hosted voice slow or down | The app falls back by itself: browser recognition, the rule parser and the browser voice. Say: "This is the offline fallback: the same flow with no AI keys." |
| Wi-Fi gone completely | Play the backup screen recording (record it beforehand; see the checklist). |
| A wrong value is heard | Good. Say "No, BP 140 by 90" and show the one-field correction. That is the product. |

## Pre-demo checklist

- [ ] Chrome, latest. Mic permission granted for the demo URL.
- [ ] Open **How this is running** and check the mode chip. Hosted mode should show ElevenLabs and Claude.
- [ ] **Reset demo data** (button in that panel), so the register starts clean and Sunita is due.
- [ ] Do one full warm-up visit 5 minutes before going on, then reset. This warms the serverless functions and the prompt cache.
- [ ] Check the timings in the panel after the warm-up. Note the Σ ms for Q&A.
- [ ] Laptop volume up; the cues and the voice must reach the back row. Test with the room's speakers if possible.
- [ ] A backup screen recording of the full demo is on the desktop.
- [ ] Phone hotspot ready in case the venue Wi-Fi fails.
