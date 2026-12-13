# Live visit demonstration

Use only invented details. Sample mode cannot tell whether someone says a real name or number. No sharing is available for the worker's own register.

## Project from one laptop

1. Run `npm run dev` and open [the split view](http://localhost:3000/demo) in Chrome. Use a 1280 × 720 or larger window at 100% zoom.
2. The left frame opens Bol Didi in Hindi with a separate sample register. Choose another language from the header if needed. The right side receives the frame's actual results through a same-origin channel. It needs no pairing service.
3. Allow microphone access. If a voice service is unavailable, use the typing panel on the worker side. The observer labels typed entries separately.
4. Open **Sample data** (अभ्यास) below the register and choose **Reset demo** (फिर से अभ्यास) to reseed visits and clear the displayed visit. Refresh retains this tab's data. Close the tab for a fresh laptop session.

## Pair two devices or tabs

1. Open [the worker app](http://localhost:3000/) in a separate browser profile with **Sample data** selected. For a phone use an HTTPS deployment. Open [the observer](http://localhost:3000/observer) on the laptop on the same deployment.
2. Before speaking, expand **Sample data** (अभ्यास) below the register and press **Share live** (लाइव दिखाएँ). Type the 10-character code on the laptop within three minutes. The code works once.
3. Keep the worker page open. The observer reconnects automatically. **Stop** on the worker invalidates the session on the server when connected. After a dropped connection, verify that the observer has returned to the pairing screen. Start sharing again to get a new code. Sessions expire after an hour.
4. The sharing server stores a bounded snapshot of the displayed visit including transcription, assistant replies, fields and alerts. No audio, PIN, API credentials or full phone database are sent to the observer. This is a demo capability, independent of the local PIN. Only give the pairing code to the intended viewer.

## Rehearse one visit

Pause after each utterance and wait for the app's question. The exact prompts depend on the extraction result.

| Say | Look for |
| --- | --- |
| Sunita Devi, saatva mahina, BP 150 by 95, pairon mein sujan, iron ki goli nahi le rahi | Sunita Devi, 150/95 and a missing next visit |
| Nahi, BP 140 by 90 | The earlier reading crossed out beside 140/90 |
| Haan | A request for missing details |
| 58 kilo | Weight filled in |
| Agle mangalvar | Follow-up date captured |
| Haan | Safety results, ANC entry, due date and monthly count after the save |

The four required fields come from the app's register definition. Completeness measures captured values, independent of confirmation. Alerts follow the existing save and amendment rules. All three registers derive from the same saved visit. A scheduled date is a local due-list entry. No external reminder is sent.

## Hosting

The server uses Server-Sent Events with a read-only bearer credential. The worker holds a different write credential. Each is retained in its own tab's session storage. The server discards expired sessions. Streaming responses reconnect periodically and resume with the latest bounded snapshot. Keep buffering disabled on reverse proxies.

A single local Node process works in memory. Restarting it clears the sessions. For Vercel or multiple instances the server needs a shared Redis REST database. On Vercel, run `vercel integration add upstash/upstash-kv` from the project folder (or use **Storage → Create Database → Upstash for Redis** in the dashboard), connect it to the project and redeploy. That sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`, which the server reads. Choose the region the functions run in (`iad1` by default) so each read stays fast. Elsewhere, set the server-only variables `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Pairing on Vercel fails closed without storage. The split view remains available. Use a dedicated demo database and account for polling costs while observers are connected.

Speech and extraction use the existing application settings. The observer never initiates AI requests. The header shows the selected language. A detection event appears only if the transcription provider returns a language during automatic detection.

## Worker screen review

These screenshots show the production build in a 360 × 740 Chrome viewport using fictional patients.

| Home | Saved visit | Register detail |
| --- | --- | --- |
| ![Greeting, work due, microphone and typing](worker-home.png) | ![Save confirmation and warnings](worker-saved.png) | ![An expanded record](worker-record.png) |

For a fallback rehearsal, start in **Type** (लिखें), enter the first line, then use **Correct the BP** (बी पी ठीक करें). Enter 140/90. Tap yes, enter the weight, choose a date and confirm. Typed and tapped responses leave the microphone off. Tap the microphone at any point to return to voice.

The worker can expand the last input to check a transcript and tap a captured field to hear it. Open the register to check a saved visit, its follow-up date and any remaining details. The observer is available only when practising with sample data.

## Offline voice and off-script checks

Before the demo, open the worker profile on the device you plan to use. Under **Listen without network**, choose **Download** on Wi-Fi. The model takes about 250 MB. Wait for the ready message and test in airplane mode. The download belongs to this browser profile. The laptop split view uses the same browser model cache while keeping visit data separate. Use **Type** if the model is unavailable.

Expand **Sample data** after a turn to see **How Didi decided**. It shows the speech source, extraction checks and relevant safety rules. Try asking about Sunita's last BP, then switch to Pooja before choosing a Sunita. For a new patient, give a different full name with a month and BP. Check that the observer clears the earlier draft and shows the new visit without marking it as a correction.
