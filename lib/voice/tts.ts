// Speaking. Hosted voice when a key is set, the browser's own voice for the
// language otherwise. Either way the caller just awaits speakAll().

import { LANG_INFO, LANGS, type Lang } from "../i18n/langs";
import { speakable } from "./spellout";

export interface Speaker {
  /**
   * Say each sentence in order. Resolves when the last one ends or on cancel.
   * `onStart` fires once, as the first sentence begins.
   */
  speakAll(texts: string[], lang: Lang, onStart?: () => void): Promise<void>;
  cancel(): void;
  /** Call from a tap handler once, so phones allow audio to start later. */
  unlock(): void;
}

// A tenth of a second of silence, as a WAV.
const SILENCE =
  "data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

function voiceFor(lang: Lang): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const want = LANG_INFO[lang].locale.toLowerCase();
  const all = window.speechSynthesis.getVoices();
  const voices = all.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang));
  if (!voices.length) return null;
  // An Indian voice first, then a network voice on Chrome (clearer), then anything.
  const indian = voices.filter((v) => v.lang.toLowerCase().replace("_", "-") === want);
  const pool = indian.length ? indian : voices;
  // Offline, a network voice would stay silent: take one that lives on the phone.
  if (typeof navigator !== "undefined" && !navigator.onLine) return pool.find((v) => v.localService) ?? pool[0];
  return pool.find((v) => /google/i.test(v.name)) ?? pool[0];
}

/** The languages this browser can speak by itself. Voices load late, so this waits briefly. */
export function browserVoices(): Promise<Set<Lang>> {
  const found = () => new Set(LANGS.filter((l) => voiceFor(l)));
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return Promise.resolve(new Set());
  if (window.speechSynthesis.getVoices().length) return Promise.resolve(found());
  return new Promise((resolve) => {
    const done = () => resolve(found());
    window.speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

/** True when the browser has not told us its voices yet (phones load them late, some never fire the event). */
function voicesUnknown(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && window.speechSynthesis.getVoices().length === 0;
}

/**
 * iPhones: after the microphone was open, Safari keeps the call-style audio
 * route and replies come out of the earpiece, quiet, or not at all; the ring
 * switch also mutes them. "playback" routes speech to the speaker for the reply,
 * "auto" hands the session back before the mic opens again. Safari 16.4+ only.
 */
function audioSession(type: "playback" | "auto"): void {
  try {
    const s = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (s && s.type !== type) s.type = type;
  } catch {
    // Not on this browser.
  }
}

export function createSpeaker(hostedVoice: () => boolean, onFallback?: () => void): Speaker {
  let run = 0;
  let audio: HTMLAudioElement | null = null;
  let wake: (() => void) | null = null;
  // Phones allow sound only after a tap: these stay false until a tap got sound through.
  let elementUnlocked = false;
  let synthPrimed = false;

  const element = () => {
    if (!audio) audio = new Audio();
    return audio;
  };

  const speakBrowser = (text: string, lang: Lang, mine: number) =>
    new Promise<void>((resolve) => {
      const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
      const voice = voiceFor(lang);
      // Phones often report no voices at first: let the phone pick its own voice for the language then.
      const guess = !voice && !!synth && voicesUnknown();
      if (!synth || (!voice && !guess)) {
        // No voice for this language here: the sentence is on screen, so give her time to read it.
        const t = setTimeout(resolve, Math.min(3500, 600 + text.length * 45));
        wake = () => {
          clearTimeout(t);
          resolve();
        };
        return;
      }
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.lang = voice ? voice.lang : LANG_INFO[lang].locale;
      u.rate = 0.9;
      // Some Chrome builds never fire "end"; do not let that freeze the flow.
      const guard = setTimeout(() => resolve(), 4000 + text.length * 140);
      const done = () => {
        clearTimeout(guard);
        resolve();
      };
      u.onend = done;
      u.onerror = done;
      wake = done;
      if (mine === run) synth.speak(u);
      else done();
    });

  const fetchClip = async (text: string, lang: Lang): Promise<string | null> => {
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) return null;
      return URL.createObjectURL(await res.blob());
    } catch {
      return null;
    }
  };

  /** Resolves true when the clip played, false when the phone refused to play it. */
  const playClip = (url: string) =>
    new Promise<boolean>((resolve) => {
      const el = element();
      const done = (ok: boolean) => {
        el.onended = null;
        el.onerror = null;
        URL.revokeObjectURL(url);
        resolve(ok);
      };
      el.onended = () => done(true);
      el.onerror = () => done(false);
      wake = () => {
        el.pause();
        done(true);
      };
      el.src = url;
      el.play().then(
        () => {
          elementUnlocked = true;
        },
        () => done(false),
      );
    });

  return {
    async speakAll(texts, lang, onStart) {
      const mine = ++run;
      // Numbers become words in the speaking language, so "150" is not read in English.
      const lines = texts.filter((t) => t.trim()).map((t) => speakable(t, lang));
      if (!lines.length) return;
      // Fetch every clip up front so there is no gap between sentences.
      const clips = hostedVoice() ? lines.map((t) => fetchClip(t, lang)) : null;
      audioSession("playback");
      try {
        // A phone browser can drop speech started right after a cancel: give it a moment.
        if (typeof window !== "undefined" && "speechSynthesis" in window && window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
          await new Promise((r) => setTimeout(r, 60));
        }
        for (let i = 0; i < lines.length; i++) {
          if (mine !== run) return;
          const url = clips ? await clips[i] : null;
          if (mine !== run) {
            if (url) URL.revokeObjectURL(url);
            return;
          }
          if (i === 0) onStart?.();
          // A clip the phone would not play is spoken by the phone's own voice instead.
          const played = url ? await playClip(url) : false;
          if (!played && mine === run) {
            if (clips) onFallback?.();
            await speakBrowser(lines[i], lang, mine);
          }
        }
      } finally {
        if (mine === run) audioSession("auto");
      }
    },
    cancel() {
      run += 1;
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
      wake?.();
      wake = null;
      audioSession("auto");
    },
    unlock() {
      // Called from every tap until it has worked once: a call outside a tap is refused
      // and must not stop the next real tap from unlocking.
      const inTap = typeof navigator === "undefined" || (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation?.isActive !== false;
      try {
        if (!elementUnlocked) {
          const el = element();
          el.src = SILENCE;
          el.play().then(
            () => {
              elementUnlocked = true;
            },
            () => {},
          );
        }
      } catch {
        // No audio element on this browser.
      }
      try {
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          const synth = window.speechSynthesis;
          synth.resume();
          // iPhones speak only if the first utterance started inside a tap: say nothing, silently.
          if (!synthPrimed && inTap) {
            const u = new SpeechSynthesisUtterance(" ");
            u.volume = 0;
            synth.speak(u);
            synthPrimed = true;
          }
        }
      } catch {
        // No speech on this browser.
      }
    },
  };
}
