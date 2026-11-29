import { isoToUtc } from "../extract/dates";
import { DEVANAGARI_NAMES, LANG_INFO, LANGS, type Lang, type Text } from "./langs";
import type { Pack } from "./pack";
import bn from "./packs/bn";
import en from "./packs/en";
import gu from "./packs/gu";
import hi from "./packs/hi";
import kn from "./packs/kn";
import ml from "./packs/ml";
import mr from "./packs/mr";
import pa from "./packs/pa";
import ta from "./packs/ta";
import te from "./packs/te";

export * from "./langs";
export type { Pack } from "./pack";

export const PACKS: Record<Lang, Pack> = { en, hi, bn, mr, te, ta, gu, kn, ml, pa };

/** Build one string per language. */
export function each(build: (pack: Pack, lang: Lang) => string): Text {
  return Object.fromEntries(LANGS.map((l) => [l, build(PACKS[l], l)])) as Text;
}

/** The same string in every language: a name, a number. */
export function same(value: string): Text {
  return each(() => value);
}

// --- Dates ---------------------------------------------------------------

const formatters = new Map<string, Intl.DateTimeFormat>();

function intl(lang: Lang, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const id = `${lang}:${JSON.stringify(opts)}`;
  let f = formatters.get(id);
  if (!f) {
    f = new Intl.DateTimeFormat(LANG_INFO[lang].locale, { ...opts, timeZone: "UTC", numberingSystem: "latn" });
    formatters.set(id, f);
  }
  return f;
}

/** "Tuesday, 1 December", for the card and for speech. */
export function longDate(iso: string, lang: Lang): string {
  const own = PACKS[lang].date;
  if (own) return own.long(iso);
  return intl(lang, { weekday: "long", day: "numeric", month: "long" }).format(new Date(isoToUtc(iso)));
}

/** "1 Dec", for register columns. */
export function shortDate(iso: string, lang: Lang): string {
  const own = PACKS[lang].date;
  if (own) return own.short(iso);
  return intl(lang, { day: "numeric", month: "short" }).format(new Date(isoToUtc(iso)));
}

/** "November 2026", for the monthly report. */
export function monthYear(iso: string, lang: Lang): string {
  const own = PACKS[lang].date;
  if (own) return own.monthYear(iso);
  return intl(lang, { month: "long", year: "numeric" }).format(new Date(isoToUtc(iso)));
}

// --- Names ---------------------------------------------------------------

/**
 * How a woman's name is written for a language. The seed register spells
 * names in Devanagari and in Latin; other scripts get the Latin spelling,
 * which is how names usually appear on forms there too.
 */
export function personName(lang: Lang, who: { name?: string; nameEn?: string }): string {
  if (!who.name) return who.nameEn ?? "";
  if (DEVANAGARI_NAMES.has(lang)) return who.name;
  return who.nameEn ?? who.name;
}
