// The languages Bol Didi can show on screen, listen in and speak back in.
// Ordered by number of speakers in India, with English first as the default.

export const LANGS = ["en", "hi", "bn", "mr", "te", "ta", "gu", "kn", "ml", "pa"] as const;

export type Lang = (typeof LANGS)[number];

/** One string per language. */
export type Text = Record<Lang, string>;

export interface LangInfo {
  code: Lang;
  /** The language's name in its own script. */
  native: string;
  /** The language's name in English. */
  english: string;
  /** Locale for dates and for the browser's speech engines. */
  locale: string;
  /** Tag passed to the browser's speech recognition. */
  stt: string;
}

export const LANG_INFO: Record<Lang, LangInfo> = {
  en: { code: "en", native: "English", english: "English", locale: "en-IN", stt: "en-IN" },
  hi: { code: "hi", native: "हिन्दी", english: "Hindi", locale: "hi-IN", stt: "hi-IN" },
  bn: { code: "bn", native: "বাংলা", english: "Bengali", locale: "bn-IN", stt: "bn-IN" },
  mr: { code: "mr", native: "मराठी", english: "Marathi", locale: "mr-IN", stt: "mr-IN" },
  te: { code: "te", native: "తెలుగు", english: "Telugu", locale: "te-IN", stt: "te-IN" },
  ta: { code: "ta", native: "தமிழ்", english: "Tamil", locale: "ta-IN", stt: "ta-IN" },
  gu: { code: "gu", native: "ગુજરાતી", english: "Gujarati", locale: "gu-IN", stt: "gu-IN" },
  kn: { code: "kn", native: "ಕನ್ನಡ", english: "Kannada", locale: "kn-IN", stt: "kn-IN" },
  ml: { code: "ml", native: "മലയാളം", english: "Malayalam", locale: "ml-IN", stt: "ml-IN" },
  pa: { code: "pa", native: "ਪੰਜਾਬੀ", english: "Punjabi", locale: "pa-IN", stt: "pa-Guru-IN" },
};

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}

/** Languages whose register shows names in Devanagari, as the seed data spells them. */
export const DEVANAGARI_NAMES: ReadonlySet<Lang> = new Set<Lang>(["hi", "mr"]);
