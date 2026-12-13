/** Nukta in Devanagari, Bengali, Gurmukhi, Gujarati, Odia and Kannada. */
const NUKTA = /[\u093C\u09BC\u0A3C\u0ABC\u0B3C\u0CBC]/g;
/** Candrabindu in each Indic script. The anusvara is the next code point. */
const CANDRABINDU = /[\u0901\u0981\u0A01\u0A81\u0B01\u0C01\u0C81\u0D01]/g;
/** Digits of every Indic script. Each block puts zero at offset 0x66. */
const INDIC_DIGIT = /[\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0B66-\u0B6F\u0BE6-\u0BEF\u0C66-\u0C6F\u0CE6-\u0CEF\u0D66-\u0D6F]/g;

/**
 * Bring a transcript to one comparable form, whichever engine produced it.
 * Speech engines disagree on nukta dots, chandrabindu, digit script and
 * punctuation, and none of that carries meaning for us.
 */
export function normalize(input: string): string {
  let s = input.normalize("NFD").replace(NUKTA, "").normalize("NFC");
  s = s.replace(/[\u200B-\u200D\uFEFF]/g, "");
  s = s.replace(CANDRABINDU, (c) => String.fromCharCode(c.charCodeAt(0) + 1)).replace(/\u0A70/g, "\u0A02");
  s = s.replace(INDIC_DIGIT, (d) => String((d.charCodeAt(0) & 0x7f) - 0x66));
  s = s.toLowerCase();
  s = s.replace(/(\d)\s*\/\s*(\d)/g, "$1 / $2");
  s = s.replace(/(\d)\.(\d)/g, "$1§$2");
  s = s.replace(/[.,;:!?।॥"'“”‘’()[\]|\-–—]/g, " ");
  s = s.replace(/§/g, ".");
  // "7वां" and "52kg" become two tokens.
  s = s.replace(/(\d)(?=[^\d\s./])/g, "$1 ").replace(/([^\d\s./])(?=\d)/g, "$1 ");
  return s.replace(/\s+/g, " ").trim();
}

/**
 * Collapse the spelling freedom of romanised Hindi: "saatva", "satva" and
 * "saatwa" are one word. Devanagari tokens pass through untouched.
 */
export function squash(token: string): string {
  if (/[\u0900-\u097F]/.test(token)) return foldDevanagari(token);
  if (!/^[a-z]+$/.test(token)) return token;
  return token
    .replace(/aa/g, "a")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/w/g, "v")
    .replace(/chh/g, "ch")
    .replace(/([a-z])\1+/g, "$1");
}

const ASPIRATE: Record<string, string> = { ख: "क", घ: "ग", छ: "च", झ: "ज", ठ: "ट", ढ: "ड", थ: "त", ध: "द", फ: "प", भ: "ब" };

/**
 * The same freedom in Devanagari. Speech engines, Whisper on the phone most
 * of all, write "सो" for "सौ", "चालिस" for "चालीस", "नभे" for "नब्बे",
 * "सात्वा" for "सातवां": long and short vowels, nasal marks, halant, doubled
 * and aspirated letters. None of that changes which word she said.
 */
export function foldDevanagari(token: string): string {
  return token
    .replace(/[\u0901\u0902\u094D]/g, "")
    .replace(/\u0940/g, "\u093F")
    .replace(/\u0942/g, "\u0941")
    .replace(/\u094C/g, "\u094B")
    .replace(/ई/g, "इ")
    .replace(/ऊ/g, "उ")
    .replace(/औ/g, "ओ")
    .replace(/[खघछझठढथधफभ]/g, (c) => ASPIRATE[c])
    .replace(/(.)\1+/gu, "$1");
}

/** Lookup key for a single glossary word in either script. */
export function key(word: string): string {
  return squash(normalize(word));
}

/** A set of glossary words, stored by lookup key. */
export function wordSet(...words: string[]): Set<string> {
  return new Set(words.map(key));
}
