// Numbers said in the speaking language. Voice engines read digits in English
// ("BP one fifty by ninety-five") even mid-Hindi, so before a line is spoken
// every number in it is written out in words: "बी पी एक सौ पचास बटा पंचानवे".
// The screen keeps digits; only the spoken text changes.
//
// The words come from Unicode CLDR's spell-out rules (lib/voice/spellout-rules.ts),
// run by the small rule-based number format (RBNF) interpreter below.

import type { Lang } from "../i18n/langs";
import { SPELLOUT_RULES } from "./spellout-rules";

interface Rule {
  base: number;
  divisor: number;
  text: string;
}

interface RuleSet {
  rules: Rule[];
  /** The "x.x" rule, for decimals. */
  decimal?: string;
}

type Book = Map<string, RuleSet>;

const books = new Map<Lang, Book>();

function parse(src: string): Book {
  const book: Book = new Map();
  let cur: RuleSet | null = null;
  for (const raw of src.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const head = line.match(/^%%?([\w-]+):$/);
    if (head) {
      cur = { rules: [] };
      book.set(head[1], cur);
      continue;
    }
    const m = line.match(/^([^:]+):\s?(.*);$/);
    if (!cur || !m) continue;
    const [, key, body] = m;
    const text = body.replace(/^'/, "");
    if (key === "x.x") cur.decimal = text;
    else if (/^\d+$/.test(key) && key.length < 16) {
      const base = Number(key);
      cur.rules.push({ base, divisor: base >= 10 ? 10 ** Math.floor(Math.log10(base)) : 1, text });
    }
  }
  for (const set of book.values()) set.rules.sort((a, b) => a.base - b.base);
  return book;
}

function bookFor(lang: Lang): Book | null {
  if (books.has(lang)) return books.get(lang)!;
  const src = SPELLOUT_RULES[lang];
  if (!src) return null;
  const book = parse(src);
  books.set(lang, book);
  return book;
}

const SUB = /(<<|>>|<%%?[\w-]+<|>%%?[\w-]+>|=%%?[\w-]+=|=[#,0.]+=)/;

function hasModulus(text: string) {
  return /(^|[^>])>(>|%%?[\w-]+>)/.test(text);
}

function format(book: Book, setName: string, n: number, depth = 0): string {
  const set = book.get(setName);
  if (!set || depth > 20) return String(n);
  let i = -1;
  for (let k = 0; k < set.rules.length && set.rules[k].base <= n; k++) i = k;
  if (i < 0) return String(n);
  let rule = set.rules[i];
  // RBNF "rollback": a rule like "101: one hundred >>" must not format 200.
  if (hasModulus(rule.text) && n % rule.divisor === 0 && rule.base % rule.divisor !== 0 && i > 0) rule = set.rules[i - 1];

  const rem = n % rule.divisor;
  // [a|b] keeps a when there is a remainder, else b; [a] keeps a or nothing.
  const text = rule.text.replace(/\[([^\]|]*)(?:\|([^\]]*))?\]/g, (_, a: string, b?: string) => (rem !== 0 ? a : (b ?? "")));

  return text
    .split(SUB)
    .map((part) => {
      if (part === "<<") return format(book, setName, Math.floor(n / rule.divisor), depth + 1);
      if (part === ">>") return format(book, setName, rem, depth + 1);
      let m = part.match(/^<%%?([\w-]+)<$/);
      if (m) return format(book, m[1], Math.floor(n / rule.divisor), depth + 1);
      m = part.match(/^>%%?([\w-]+)>$/);
      if (m) return format(book, m[1], rem, depth + 1);
      m = part.match(/^=%%?([\w-]+)=$/);
      if (m) return format(book, m[1], n, depth + 1);
      if (/^=[#,0.]+=$/.test(part)) return String(n);
      return part;
    })
    .join("");
}

/** One whole number in words, or null when this language has no rules here. */
export function spellNumber(n: number, lang: Lang): string | null {
  const book = bookFor(lang);
  if (!book || !Number.isInteger(n) || n < 0 || n > 999_999_999) return null;
  return format(book, "spellout-numbering", n).replace(/\s+/g, " ").trim();
}

function spellDecimal(int: string, frac: string, lang: Lang): string | null {
  const book = bookFor(lang)!;
  const rule = book.get("spellout-numbering")?.decimal ?? book.get("spellout-cardinal")?.decimal;
  const whole = spellNumber(Number(int), lang);
  if (!rule || !whole) return null;
  const point = rule.replace(/<<|>>/g, "").trim();
  const digits = [...frac].map((d) => spellNumber(Number(d), lang)).join(" ");
  return `${whole} ${point} ${digits}`;
}

// Native digit blocks: Devanagari, Bengali, Gurmukhi, Gujarati, Tamil, Telugu, Kannada, Malayalam.
const DIGIT_ZEROS = [0x966, 0x9e6, 0xa66, 0xae6, 0xbe6, 0xc66, 0xce6, 0xd66];

function asciiDigits(text: string) {
  return text.replace(/[०-९০-৯੦-੯૦-૯௦-௯౦-౯೦-೯൦-൯]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const zero = DIGIT_ZEROS.find((z) => code >= z && code <= z + 9)!;
    return String(code - zero);
  });
}

/**
 * The line as it should be spoken: every number written out in the language.
 * English is left alone; English voices already read digits correctly.
 */
export function speakable(text: string, lang: Lang): string {
  if (lang === "en" || !SPELLOUT_RULES[lang]) return text;
  return asciiDigits(text).replace(/(\d+)(?:\.(\d+))?/g, (whole, int: string, frac?: string) => {
    const words = frac ? spellDecimal(int, frac, lang) : spellNumber(Number(int), lang);
    return words ?? whole;
  });
}
