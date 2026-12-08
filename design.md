# Design: built around her

Why the screen looks and behaves the way it does. Every rule starts from the person holding the phone: an ASHA on a home visit, a ₹8–12k Android in one hand, often outdoors, often with the family listening, in any of ten languages. When a design choice and her situation disagree, her situation wins.

Code: `app/globals.css` (the comments carry the same reasons), `app/layout.tsx` (viewport), `components/App.tsx`, `components/VisitCard.tsx`, `components/LanguageSheet.tsx`, `components/icons.tsx`. Decision: D25 in [decision.md](decision.md).

---

## 1. Her phone and how she holds it

| What we know | What the screen does |
|---|---|
| Most ASHA phones are budget Androids, 360–412 CSS px wide, about 640–915 tall. Many still run 720p screens. | The phone layout is designed at **360 px first** and checked at 360×780, 360×640, 412×915, 800×1280 (tablet), 780×360 (landscape) and 1366×768 (laptop at a demo table). Nothing scrolls sideways at any of them, in any language, at the largest text size. |
| She holds it in one hand, the other hand busy (register, BP cuff, a child). | The **mic is at the bottom centre**, where a thumb rests. It is the biggest thing on the screen (88 px; 76 px on short phones; 62 px sideways). Everything else she taps is at least **48 px** (header pills 48, big answers 56, try line 52). |
| The browser bar comes and goes; the phone may have a notch, a punch-hole or a gesture bar. | `viewport-fit=cover` plus `env(safe-area-inset-*)` on the header, page and dock: the indigo runs under the notch and gesture bar, the words never do. |
| The page must always scroll clear of the fixed mic dock, but the dock's height changes (a long Tamil status line, bigger text, landscape). | The app **measures the dock** (`ResizeObserver` → `--dock-h`) and pads the page by exactly that much. Checked: the last element ends 24 px above the dock at 125% Tamil and in landscape. |
| Sometimes she turns the phone sideways on a doorstep to show the family. | A **landscape tier** (`max-height: 520px`): the dock becomes one slim row and the tagline goes. The dock went from about 40% of a 360 px-tall screen to 27%. |
| On a laptop at the demo table the screen is wide. | At ≥960 px: two columns, the speaking side in indigo on the left, her card and registers on the right, each scrolling on its own. |

## 2. Reading it outdoors, at arm's length

- **Contrast for sunlight.** Body text is `--ink #1a1c29` on white (16:1). Secondary text `--muted` is 6.3:1. The faintest text (placeholders, "Not said yet") was `#9a9fb3`, only **2.6:1**, unreadable in sun; it is now `#6c7187`, **4.8:1**.
- **The numbers she checks are the biggest words.** The BP reading is the largest text on the card (34 px), tabular figures, and **never breaks across lines**: `150/95` stays on one line in a half-width cell on a 360 px phone at any text size (it used to wrap to "150/9 / 5").
- **Text size she controls.** Three sizes (100%, 112.5%, 125%) under the screen-language picker, each button showing two letters of her own script at that size. Every size on the page is in `rem`, so one number scales all of it. Saved on the phone (`boldidi.settings.text`). The logo is the exception: it stays the same size, and if the header runs out of room (Tamil at 125% on 360 px) the word "Bol Didi" gives way and the mark stands alone, rather than being cut to "Bol Di".

## 3. Ten scripts

- **One type family for every script** (Anek, a cut per script), so Tamil and Hindi look like the same app, not a fallback font.
- **More room between lines for Indian scripts.** Matras, conjuncts and Tamil/Malayalam vowel signs sit above and below the line and touch the line above at Latin spacing. Any non-English screen gets line-height 1.65 (1.6 on the big conversation lines, 1.4 on field values).
- **Long words wrap, never overflow.** Tamil, Malayalam, Telugu and Kannada words can be very long; labels and status lines may break anywhere rather than run off the screen.
- **Each language named in its own script** in the picker, with its name in the current screen language underneath.

## 4. Colour means one thing each

| Colour | Means | Never used for |
|---|---|---|
| **Indigo** `#1f2766` | Structure: header, dock, the register's ink. Also "a setting that is on" is shown white-on-indigo. | Status |
| **Haldi** `#f2b01e` | **Only "your turn to speak"**: the mic, the field being asked for, the chip's play dot. | Anything else. The quiet switch used to turn haldi when on; that broke the rule, so "on" is now white like the language pill, with a crossed-out speaker icon. |
| **Red** | Danger: refer now, urgent banner. | Decoration |
| **Amber** | Check this: an unsure value (wavy underline), advice. | Danger |
| **Green** | Done: confirmed field, saved stamp, referral followed up. | |

A colour is never the only signal: unsure values also have a wavy underline and a tag; confirmed fields a tick; alerts an icon and words; quiet mode a different icon as well as a different fill.

## 5. Low literacy and many hands

- **A picture beside every field** on the visit card (a woman for name, a moon for month, a heart with a pulse for BP, a scale, a tablet, a raised hand for symptoms, a calendar for next visit), so the card can be read by shape before word. The icon turns indigo for the field being asked about and green when confirmed.
- **Big tap answers** appear after one unusable reply (D24), in the same words speech would use.
- **Haptics as well as sound:** a 20 ms buzz when the mic takes her press (she can't always see the screen change in sun); in quiet mode a buzz for a reply and a double buzz for an alert.

## 6. Her real day: interruptions

- **A visit survives a phone call.** The visit in progress (state, last reply, what she said) is kept on the phone after every turn. If the tab is killed by a call, a low-memory reload or a dead battery, it comes back on reopen, **the same day within three hours**, at the top of the page, with an indigo note ("Your unfinished visit is back. Carry on where you stopped.") in her language. It is forgotten once the visit is saved or dropped. Indigo, not amber: it is good news.
- **Quiet mode** for when the family is listening (D24).

## 7. What is for her and what is for the demo

On a phone, after a visit, the screen used to land on "Try without a mic" with three demo lines and a typing box: the demo crowding out her card. Now:
- **"Try without a mic" and typing fold into one line** on a phone (open on a wide screen, where it is the demo table's main control). If the phone has no speech support, it opens by itself and puts her in the typing box.
- After she types a line on a phone, the keyboard goes away and the page scrolls up to the reply.
- **"Browser voice, no keys needed"** (which engine is running) is hidden on phones. It is for the judges, not for her, and is still in "How this runs" at the bottom and beside the talk on a wide screen.

## 8. Light and dark

Both, her choice. Under the screen language and text size there is **Screen: Light · Dark · Auto**. Auto (the default) follows the phone's own day/night setting and switches live when the phone does. Light suits daylight and sun; dark suits evening visits, where a white screen in a home lit by one bulb is a torch in her face and the woman's. The choice is saved on the phone (`boldidi.settings.theme`).

- A tiny script in `<head>` (`THEME_BOOT` in `lib/theme.ts`) applies the saved choice **before the page is drawn**, so a dark phone never flashes white on load. The CSS reads `data-theme` on `<html>`.
- The phone's status bar (`theme-color`) follows the choice too: indigo by day, a deeper indigo at night.
- Dark: page `#0e1126`, cards `#191d38`. Every semantic colour has a night value that keeps at least **5.5:1** (faint 5.5, muted 7.5, indigo text 9.0, red 6.9, amber 8.2, green 8.0). The urgent banner keeps a deep red behind white words (6.5:1). Haldi stays haldi.

## 9. Data, battery, privacy

- No images; icons are inline SVG. Fonts are about 104 KB for all ten scripts and load once.
- Animation respects `prefers-reduced-motion`.
- Everything stays on the phone (`localStorage`); the kept visit is cleared when the visit ends. No tracking, no location.

## Checked

- 232 tests, `tsc`, `eslint`, `next build` pass.
- Headless Chrome at the six sizes above, light and dark, Hindi, Tamil at 125%, Malayalam: no sideways scroll, no element past the right edge, the page clears the dock, the visit comes back after a reload.

## Still open

- Real-phone check on a ₹8–10k Android in daylight (the contrast numbers are computed, not seen in sun).
- Native-speaker review of the new strings (`textSize`, `textSizeSample`, `resumed`, `theme`, `themeLight`, `themeDark`, `themeAuto`) in the 8 languages beyond Hindi and English.
- A high-contrast option for direct sun may still be needed after that check.
