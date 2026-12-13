import { key, wordSet } from "./normalize";
import { ORDINAL_TAILS, type Tok } from "./numbers";

const DAY = 86_400_000;

export function isoToUtc(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function utcToIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  return utcToIso(isoToUtc(iso) + days * DAY);
}

export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return utcToIso(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d, lastDay)));
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((isoToUtc(toIso) - isoToUtc(fromIso)) / DAY);
}

/** Today's date in the device's own time zone. */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const WEEKDAYS: string[][] = [
  ["ravivar", "itvar", "sunday", "रविवार", "इतवार", "संडे"],
  ["somvar", "monday", "सोमवार", "मंडे"],
  ["mangalvar", "mangal", "tuesday", "मंगलवार", "मंगल", "ट्यूजडे"],
  ["budhvar", "budh", "wednesday", "बुधवार", "बुध"],
  ["guruvar", "brihaspativar", "veervar", "thursday", "गुरुवार", "बृहस्पतिवार", "वीरवार"],
  ["shukravar", "shukrvar", "friday", "शुक्रवार", "फ्राइडे"],
  ["shanivar", "shanichar", "saturday", "शनिवार", "शनिचर"],
];
const WEEKDAY = new Map<string, number>();
WEEKDAYS.forEach((words, day) => words.forEach((w) => WEEKDAY.set(key(w), day)));

const MONTHS: string[][] = [
  ["january", "jan", "जनवरी"], ["february", "feb", "फरवरी"], ["march", "मार्च"],
  ["april", "अप्रैल"], ["may", "मई"], ["june", "जून"], ["july", "जुलाई"],
  ["august", "aug", "अगस्त"], ["september", "sept", "सितंबर", "सितम्बर"],
  ["october", "oct", "अक्टूबर", "अक्तूबर"], ["november", "nov", "नवंबर", "नवम्बर"],
  ["december", "dec", "दिसंबर", "दिसम्बर"],
];
const MONTH_NAME = new Map<string, number>();
MONTHS.forEach((words, m) => words.forEach((w) => MONTH_NAME.set(key(w), m)));

const NEXT = wordSet("agle", "agla", "agli", "अगले", "अगला", "अगली", "next", "aane", "आने");
const AFTER = wordSet("baad", "bad", "बाद", "later", "after");
const DAYS = wordSet("din", "dino", "दिन", "दिनों", "day", "days", "roz", "रोज");
const WEEKS = wordSet("hafte", "hafta", "hafton", "हफ्ते", "हफ्ता", "हफ्तों", "saptah", "सप्ताह", "week", "weeks");
const MONTH_WORDS = wordSet("mahine", "mahina", "mahino", "महीने", "महीना", "महीनों", "month", "months", "माह");
const TOMORROW = wordSet("kal", "कल", "tomorrow");
const DAY_AFTER = wordSet("parson", "parso", "परसों", "परसो");
const TODAY = wordSet("aaj", "आज", "today");
const DATE_WORD = wordSet("tareekh", "tarikh", "तारीख", "date");
/** Words that mark the sentence as being about the next appointment. */
const CUE = wordSet(
  "jaanch", "janch", "जांच", "visit", "विजिट", "dobara", "दोबारा", "check", "checkup", "appointment", "again", "come",
  "agli", "अगली", "agla", "अगला", "agle", "अगले", "next", "bulaya", "बुलाया",
  "tareekh", "तारीख",
);
/** "mangalvar ko": the postposition that turns a weekday into an appointment. */
const ON = wordSet("ko", "को");
/** English puts the "after" first: "in 15 days", "after two weeks". */
const LEAD = wordSet("in", "after");

/** A word that makes the number before it a date: "30 february", "15 tareekh", "10 din". */
export function isDateUnit(sq: string): boolean {
  return MONTH_NAME.has(sq) || DATE_WORD.has(sq) || DAYS.has(sq) || WEEKS.has(sq);
}

export interface DateHit {
  iso: string;
  conf: number;
  used: number[];
}

/**
 * Find the next-visit date in a sentence. When `permissive` is false the
 * sentence is free speech about the whole visit, so a bare "kal" or weekday
 * only counts if the sentence also talks about a next appointment. When she
 * is answering "agli jaanch ki tareekh?" directly, anything date-like counts.
 */
export function parseDate(
  toks: Tok[],
  today: string,
  opts: { permissive: boolean; used?: Set<number> },
): DateHit | null {
  const used = opts.used ?? new Set<number>();
  const sq = toks.map((t) => t.sq);
  const at = (i: number) => sq[i] ?? "";
  const freeNum = (i: number) => (toks[i]?.num !== undefined && !used.has(i) ? toks[i].num! : undefined);
  const hasCue = opts.permissive || sq.some((w) => CUE.has(w));
  const todayDow = new Date(isoToUtc(today)).getUTCDay();
  const [ty, tm, td] = today.split("-").map(Number);

  const nextWeekday = (dow: number) => {
    const gap = (dow - todayDow + 7) % 7 || 7;
    return addDays(today, gap);
  };

  for (let i = 0; i < toks.length; i++) {
    const n = freeNum(i);

    // "15 din baad", "do hafte baad", "ek mahine baad"
    if (n !== undefined && Number.isInteger(n) && n > 0) {
      // Step over the tail of "6th" or "6 वीं".
      const u = ORDINAL_TAILS.has(at(i + 1)) ? i + 2 : i + 1;
      const unit = at(u);
      const after = AFTER.has(at(u + 1)) || AFTER.has(at(u + 2)) || LEAD.has(at(i - 1));
      if (DAYS.has(unit) && (after || opts.permissive) && n <= 120) {
        return { iso: addDays(today, n), conf: 0.9, used: [i] };
      }
      if (WEEKS.has(unit) && (after || opts.permissive) && n <= 16) {
        return { iso: addDays(today, n * 7), conf: 0.9, used: [i] };
      }
      if (MONTH_WORDS.has(unit) && after && n <= 4) {
        return { iso: addMonths(today, n), conf: 0.9, used: [i] };
      }
      // "5 december" / "5 दिसंबर"
      if (MONTH_NAME.has(unit) && n >= 1 && n <= 31) {
        const iso = dayInMonth(n, MONTH_NAME.get(unit)!, ty, today);
        // "30 february" is no date at all: leave it for her to say again.
        if (iso) return { iso, conf: 0.9, used: [i] };
      }
      // "10/12", said or written the Indian way round: day, then month.
      if (at(i + 1) === "/" && hasCue && n >= 1 && n <= 31) {
        const m = freeNum(i + 2);
        if (m !== undefined && Number.isInteger(m) && m >= 1 && m <= 12) {
          const iso = dayInMonth(n, m - 1, ty, today);
          if (iso) return { iso, conf: 0.8, used: [i, i + 2] };
        }
      }
      // "15 tareekh"
      if (DATE_WORD.has(unit) && n >= 1 && n <= 31) {
        return { iso: dayOfMonth(n, ty, tm, td), conf: 0.85, used: [i] };
      }
    }

    // "december 5"
    if (MONTH_NAME.has(at(i))) {
      const m = freeNum(i + 1);
      if (m !== undefined && m >= 1 && m <= 31) {
        const iso = dayInMonth(m, MONTH_NAME.get(at(i))!, ty, today);
        if (iso) return { iso, conf: 0.9, used: [i + 1] };
      }
    }

    if (NEXT.has(at(i))) {
      if (WEEKS.has(at(i + 1))) return { iso: addDays(today, 7), conf: 0.85, used: [] };
      if (MONTH_WORDS.has(at(i + 1))) return { iso: addMonths(today, 1), conf: 0.8, used: [] };
      const dow = WEEKDAY.get(at(i + 1));
      if (dow !== undefined) return { iso: nextWeekday(dow), conf: 0.9, used: [] };
    }

    const dow = WEEKDAY.get(at(i));
    if (dow !== undefined && (hasCue || ON.has(at(i + 1)))) return { iso: nextWeekday(dow), conf: 0.85, used: [] };

    if (hasCue) {
      if (DAY_AFTER.has(at(i))) return { iso: addDays(today, 2), conf: 0.85, used: [] };
      if (TOMORROW.has(at(i))) return { iso: addDays(today, 1), conf: 0.85, used: [] };
    }
    if (opts.permissive && TODAY.has(at(i))) return { iso: today, conf: 0.8, used: [] };
  }

  // Answering the date question with just "pandrah": the 15th. Not when she
  // named a month: "30 february" was a date that doesn't exist.
  if (opts.permissive && !sq.some((w) => MONTH_NAME.has(w))) {
    const i = toks.findIndex((t, idx) => t.num !== undefined && !used.has(idx));
    const n = i >= 0 ? toks[i].num! : undefined;
    if (n !== undefined && Number.isInteger(n) && n >= 1 && n <= 31) {
      return { iso: dayOfMonth(n, ty, tm, td), conf: 0.7, used: [i] };
    }
  }
  return null;
}

/** The coming Nth: this month if it is still ahead, otherwise next month. */
function dayOfMonth(n: number, y: number, m: number, d: number): string {
  const monthOffset = n > d ? 0 : 1;
  const first = new Date(Date.UTC(y, m - 1 + monthOffset, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return utcToIso(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(n, last)));
}

/**
 * The coming "N month". A date just behind us ("6 November" said on the 27th)
 * is far more likely a slip than an appointment eleven months away, so it is
 * kept in this year and left for the plausibility check to question.
 */
function dayInMonth(n: number, month: number, year: number, today: string): string | null {
  // "30 february" is no date at all; 29 February only in a leap year.
  const fits = (y: number) => Number.isInteger(n) && n >= 1 && n <= new Date(Date.UTC(y, month + 1, 0)).getUTCDate();
  const thisYear = fits(year) ? utcToIso(Date.UTC(year, month, n)) : null;
  if (thisYear && thisYear >= today) return thisYear;
  const nextYear = fits(year + 1) ? utcToIso(Date.UTC(year + 1, month, n)) : null;
  if (nextYear && daysBetween(today, nextYear) <= 150) return nextYear;
  return thisYear;
}
