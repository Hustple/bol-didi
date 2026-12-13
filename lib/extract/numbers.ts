import { canonical } from "./lexicon";
import { key, normalize, squash, wordSet } from "./normalize";

/** One unit of a transcript: a word, or a whole spoken number. */
export interface Tok {
  raw: string;
  /** Comparable form: squashed Latin or normalised Devanagari. */
  sq: string;
  num?: number;
  /** Set when the word is an ordinal ("saatva", "सातवां", "7th"). */
  ord?: number;
}

// Hindi has a separate word for every number up to 99, so this is a table.
// Index is the value.
const HINDI_DEVANAGARI: string[][] = [
  ["शून्य", "जीरो"], ["एक"], ["दो"], ["तीन"], ["चार"], ["पांच", "पाच"], ["छह", "छः", "छे", "छ"], ["सात"], ["आठ"], ["नौ"],
  ["दस"], ["ग्यारह"], ["बारह"], ["तेरह"], ["चौदह"], ["पंद्रह", "पन्द्रह"], ["सोलह"], ["सत्रह"], ["अठारह"], ["उन्नीस"],
  ["बीस"], ["इक्कीस"], ["बाईस"], ["तेईस"], ["चौबीस"], ["पच्चीस"], ["छब्बीस"], ["सत्ताईस"], ["अट्ठाईस", "अठाईस"], ["उनतीस"],
  ["तीस"], ["इकतीस", "इकत्तीस"], ["बत्तीस"], ["तैंतीस"], ["चौंतीस"], ["पैंतीस"], ["छत्तीस"], ["सैंतीस"], ["अड़तीस"], ["उनतालीस"],
  ["चालीस"], ["इकतालीस"], ["बयालीस"], ["तैंतालीस"], ["चौवालीस", "चवालीस"], ["पैंतालीस"], ["छियालीस"], ["सैंतालीस"], ["अड़तालीस"], ["उनचास"],
  ["पचास"], ["इक्यावन"], ["बावन"], ["तिरपन"], ["चौवन"], ["पचपन"], ["छप्पन"], ["सत्तावन"], ["अट्ठावन", "अठावन"], ["उनसठ"],
  ["साठ"], ["इकसठ"], ["बासठ"], ["तिरसठ"], ["चौंसठ"], ["पैंसठ"], ["छियासठ"], ["सड़सठ"], ["अड़सठ"], ["उनहत्तर"],
  ["सत्तर"], ["इकहत्तर"], ["बहत्तर"], ["तिहत्तर"], ["चौहत्तर"], ["पचहत्तर"], ["छिहत्तर"], ["सतहत्तर"], ["अठहत्तर"], ["उनासी", "उन्यासी"],
  ["अस्सी"], ["इक्यासी"], ["बयासी"], ["तिरासी"], ["चौरासी"], ["पचासी"], ["छियासी"], ["सत्तासी"], ["अट्ठासी", "अठासी"], ["नवासी"],
  ["नब्बे"], ["इक्यानवे", "इक्यानबे"], ["बानवे", "बानबे"], ["तिरानवे", "तिरानबे"], ["चौरानवे", "चौरानबे"], ["पंचानवे", "पंचानबे", "पचानवे"], ["छियानवे", "छियानबे"], ["सत्तानवे", "सत्तानबे"], ["अट्ठानवे", "अट्ठानबे", "अठानवे"], ["निन्यानवे", "निन्यानबे"],
];

const HINDI_LATIN: string[][] = [
  ["shunya", "zero"], ["ek"], ["do"], ["teen"], ["char"], ["paanch"], ["chhe", "chah", "chhah", "cheh"], ["saat"], ["aath"], ["nau"],
  ["das", "dus"], ["gyarah", "gyara"], ["barah"], ["terah"], ["chaudah", "chauda"], ["pandrah", "pandra", "pandhra"], ["solah", "sola"], ["satrah", "satra"], ["atharah", "athara"], ["unnis"],
  ["bees"], ["ikkis"], ["bais"], ["teis"], ["chaubis", "chobis"], ["pachchis", "pachis", "pacchis"], ["chhabbis"], ["sattais"], ["atthais", "athais"], ["untis", "unatis"],
  ["tees"], ["ikatis", "iktis"], ["battis"], ["taintis", "tentis"], ["chauntis", "chautis"], ["paintis", "pentis"], ["chhattis"], ["saintis", "sentis"], ["adtis", "artis"], ["untalis", "unchalis"],
  ["chalis"], ["iktalis", "ikatalis"], ["bayalis"], ["taintalis", "tentalis"], ["chauvalis", "chavalis"], ["paintalis", "pentalis"], ["chhiyalis"], ["saintalis", "sentalis"], ["adtalis", "artalis"], ["unchas"],
  ["pachas"], ["ikyavan"], ["bavan"], ["tirpan"], ["chauvan", "chavan"], ["pachpan"], ["chhappan"], ["sattavan"], ["atthavan", "athavan"], ["unsath"],
  ["saath"], ["iksath"], ["basath"], ["tirsath"], ["chaunsath", "chausath"], ["painsath", "pensath"], ["chhiyasath"], ["sadsath", "sarsath"], ["adsath", "arsath"], ["unhattar"],
  ["sattar"], ["ikhattar"], ["bahattar"], ["tihattar"], ["chauhattar"], ["pachhattar"], ["chhihattar"], ["sathattar", "satahattar"], ["athhattar", "athattar"], ["unasi", "unyasi"],
  ["assi"], ["ikyasi"], ["bayasi"], ["tirasi"], ["chaurasi"], ["pachasi"], ["chhiyasi"], ["sattasi"], ["atthasi", "athasi"], ["navasi"],
  ["nabbe"], ["ikyanve", "ikyanbe"], ["banve", "banbe"], ["tiranve", "tiranbe"], ["chauranve", "chauranbe"], ["panchanve", "panchanbe", "pachanve"], ["chhiyanve"], ["sattanve", "sattanbe"], ["atthanve", "athanve"], ["ninyanve", "ninyanbe"],
];

// Marathi, where it differs from Hindi (index is the value; empty where the
// Hindi word is the same or the Marathi one clashes, as "तेरा" is "your" in Hindi).
// Needs a native speaker's review.
const MARATHI: string[][] = [
  [], [], ["दोन"], [], [], [], ["सहा"], [], [], ["नऊ"],
  ["दहा"], ["अकरा"], ["बारा"], [], ["चौदा"], ["पंधरा"], ["सोळा"], ["सतरा"], ["अठरा"], ["एकोणीस"],
  ["वीस"], ["एकवीस"], ["बावीस"], ["तेवीस"], ["चोवीस"], ["पंचवीस"], ["सव्वीस"], ["सत्तावीस"], ["अठ्ठावीस", "अठ्ठाविस"], ["एकोणतीस"],
  [], ["एकतीस"], [], ["तेहेतीस", "तेहतीस"], ["चौतीस"], ["पस्तीस"], [], ["सदतीस"], [], ["एकोणचाळीस"],
  ["चाळीस"], ["एकेचाळीस", "एक्केचाळीस"], ["बेचाळीस"], ["त्रेचाळीस"], ["चव्वेचाळीस", "चौवेचाळीस"], ["पंचेचाळीस"], ["सेहेचाळीस", "शेहेचाळीस"], ["सत्तेचाळीस"], ["अठ्ठेचाळीस"], ["एकोणपन्नास"],
  ["पन्नास"], ["एक्कावन्न", "एक्कावन"], ["बावन्न"], ["त्रेपन्न"], ["चोपन्न"], ["पंचावन्न", "पंचावन"], ["छप्पन्न"], ["सत्तावन्न"], ["अठ्ठावन्न"], ["एकोणसाठ"],
  [], ["एकसष्ट"], ["बासष्ट"], ["त्रेसष्ट"], ["चौसष्ट"], ["पासष्ट"], ["सहासष्ट"], ["सदुसष्ट", "सडुसष्ट"], ["अडुसष्ट"], ["एकोणसत्तर"],
  [], ["एक्काहत्तर"], ["बाहत्तर"], ["त्र्याहत्तर"], ["चौऱ्याहत्तर", "चौर्याहत्तर"], ["पंच्याहत्तर"], ["शहात्तर", "शाहत्तर"], ["सत्त्याहत्तर"], ["अठ्ठ्याहत्तर"], ["एकोणऐंशी"],
  ["ऐंशी"], ["एक्याऐंशी"], ["ब्याऐंशी"], ["त्र्याऐंशी"], ["चौऱ्याऐंशी", "चौर्याऐंशी"], ["पंच्याऐंशी"], ["शहाऐंशी"], ["सत्त्याऐंशी"], ["अठ्ठ्याऐंशी"], ["एकोणनव्वद"],
  ["नव्वद"], ["एक्याण्णव"], ["ब्याण्णव"], ["त्र्याण्णव"], ["चौऱ्याण्णव", "चौर्याण्णव"], ["पंच्याण्णव"], ["शहाण्णव"], ["सत्त्याण्णव"], ["अठ्ठ्याण्णव"], ["नव्व्याण्णव"],
];
/** Marathi hundreds, split into the parser's words: "एकशे अठरा" is "एक सौ अठरा". */
const MARATHI_HUNDREDS: Record<string, string> = { "एकशे": "एक सौ", "शंभर": "सौ", "दोनशे": "दो सौ" };
/** Bengali "নয়" is "nine" and also "is not": nine only right before "মাস" (month). */
const BENGALI_NINE = normalize("নয়");

const ENGLISH: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const ENGLISH_ORDINALS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9,
};

// Hindi ordinals that are not simply "number + va".
const IRREGULAR_ORDINALS: Record<number, string[]> = {
  1: ["pehla", "pahla", "pehle", "pahle", "pehli", "पहला", "पहले", "पहली"],
  2: ["doosra", "dusra", "doosre", "dusre", "doosri", "दूसरा", "दूसरे", "दूसरी"],
  3: ["teesra", "tisra", "teesre", "tisre", "teesri", "तीसरा", "तीसरे", "तीसरी"],
  4: ["chautha", "chauthe", "chotha", "chauthi", "चौथा", "चौथे", "चौथी"],
  6: ["chhatha", "chhata", "chhathe", "chhathva", "छठा", "छठे", "छठवां", "छठी"],
};

type Source = "digit" | "hi" | "en";

/** word key → value, with the language it came from. */
export const NUMBER_WORDS = new Map<string, { v: number; src: Source }>();
/** Every key that maps to more than one value. Must stay empty. */
export const NUMBER_COLLISIONS: string[] = [];

function addNumber(word: string, v: number, src: Source) {
  const k = key(word);
  const seen = NUMBER_WORDS.get(k);
  if (seen && seen.v !== v) NUMBER_COLLISIONS.push(`${word}: ${seen.v} vs ${v}`);
  NUMBER_WORDS.set(k, { v, src });
}

HINDI_DEVANAGARI.forEach((words, v) => words.forEach((w) => addNumber(w, v, "hi")));
HINDI_LATIN.forEach((words, v) => words.forEach((w) => addNumber(w, v, "hi")));
MARATHI.forEach((words, v) => words.forEach((w) => addNumber(w, v, "hi")));
Object.entries(ENGLISH).forEach(([w, v]) => addNumber(w, v, "en"));

const ORDINAL_WORDS = new Map<string, number>();
Object.entries(IRREGULAR_ORDINALS).forEach(([v, words]) =>
  words.forEach((w) => ORDINAL_WORDS.set(key(w), Number(v))),
);
Object.entries(ENGLISH_ORDINALS).forEach(([w, v]) => ORDINAL_WORDS.set(key(w), v));

const HUNDRED = wordSet("sau", "सौ", "hundred");
/** "dedh" and "dhai" stand for 1.5 and 2.5 on their own. */
const FRACTIONS = new Map<string, number>([
  [key("dedh"), 1.5], [key("derh"), 1.5], [key("डेढ़"), 1.5],
  [key("dhai"), 2.5], [key("adhai"), 2.5], [key("ढाई"), 2.5], [key("अढ़ाई"), 2.5],
]);
/** "sava", "saadhe" and "paune" shift the number that follows. */
const MODIFIERS = new Map<string, number>([
  [key("sava"), 0.25], [key("सवा"), 0.25],
  [key("saadhe"), 0.5], [key("sadhe"), 0.5], [key("साढ़े"), 0.5],
  [key("paune"), -0.25], [key("पौने"), -0.25],
]);

const ORDINAL_SUFFIX = /(वां|वा|वें|वे|वीं|वी|van|ven|vin|va|ve|vi)$/;
/** Bare suffix tokens left behind when "7वां" or "7th" is split. */
export const ORDINAL_TAILS = wordSet("वां", "वा", "वें", "वे", "वीं", "वी", "va", "van", "ve", "th", "st", "nd", "rd");

type Atom =
  | { kind: "num"; v: number; src: Source; raw: string }
  | { kind: "hundred"; raw: string }
  | { kind: "frac"; v: number; raw: string }
  | { kind: "mod"; d: number; raw: string }
  | { kind: "word"; raw: string; sq: string; ord?: number };

function ordinalOf(sq: string): number | undefined {
  const direct = ORDINAL_WORDS.get(sq);
  if (direct !== undefined) return direct;
  const stem = sq.replace(ORDINAL_SUFFIX, "");
  if (stem === sq || !stem) return undefined;
  const n = NUMBER_WORDS.get(squash(stem));
  return n && n.v >= 1 && n.v <= 31 ? n.v : undefined;
}

function toAtom(raw: string): Atom {
  if (/^\d+(\.\d+)?$/.test(raw)) return { kind: "num", v: Number(raw), src: "digit", raw };
  const sq = squash(raw);
  if (HUNDRED.has(sq)) return { kind: "hundred", raw };
  const frac = FRACTIONS.get(sq);
  if (frac !== undefined) return { kind: "frac", v: frac, raw };
  const mod = MODIFIERS.get(sq);
  if (mod !== undefined) return { kind: "mod", d: mod, raw };
  const n = NUMBER_WORDS.get(sq);
  if (n) return { kind: "num", v: n.v, src: n.src, raw };
  return { kind: "word", raw, sq, ord: ordinalOf(sq) };
}

const isWholeUnder100 = (a: Atom | undefined): a is Extract<Atom, { kind: "num" }> =>
  !!a && a.kind === "num" && Number.isInteger(a.v) && a.v < 100;

/** English "ninety five": tens followed by a unit. Returns value and atoms used. */
function englishTens(atoms: Atom[], i: number): { v: number; used: number } | null {
  const a = atoms[i];
  if (!a || a.kind !== "num" || a.src !== "en") return null;
  const b = atoms[i + 1];
  if (a.v >= 20 && a.v % 10 === 0 && b && b.kind === "num" && b.src === "en" && b.v >= 1 && b.v <= 9) {
    return { v: a.v + b.v, used: 2 };
  }
  return { v: a.v, used: 1 };
}

/**
 * Split a transcript into tokens, folding spoken numbers into single numeric
 * tokens: "ek sau pachas", "dedh sau", "one fifty" and "150" all become 150.
 */
export function tokenize(text: string): Tok[] {
  const norm = normalize(text);
  if (!norm) return [];
  // Words in other Indian languages become the parser's own words first.
  const words = norm.split(" ");
  const atoms = words
    .flatMap((w, i) =>
      (w === BENGALI_NINE && canonical(words[i + 1] ?? "") === "mahina"
        ? "nau"
        : (MARATHI_HUNDREDS[w] ?? canonical(w))
      ).split(" "),
    )
    .map(toAtom);
  const toks: Tok[] = [];
  const emit = (from: number, to: number, num: number) => {
    const raw = atoms.slice(from, to).map((a) => a.raw).join(" ");
    toks.push({ raw, sq: raw, num });
  };

  let i = 0;
  while (i < atoms.length) {
    const a = atoms[i];

    if (a.kind === "word") {
      toks.push({ raw: a.raw, sq: a.sq, ord: a.ord });
      i += 1;
      continue;
    }

    if (a.kind === "mod") {
      // "saadhe pachas" = 50.5, "sava sau" = 125, "paune do sau" = 175
      const next = atoms[i + 1];
      let j = i + 1;
      let v: number;
      if (isWholeUnder100(next)) {
        v = next.v + a.d;
        j = i + 2;
      } else if (next && next.kind === "hundred") {
        v = 1 + a.d;
      } else {
        toks.push({ raw: a.raw, sq: squash(a.raw) });
        i += 1;
        continue;
      }
      if (atoms[j]?.kind === "hundred") {
        v *= 100;
        j += 1;
      }
      emit(i, j, v);
      i = j;
      continue;
    }

    if (a.kind === "frac") {
      let j = i + 1;
      let v = a.v;
      if (atoms[j]?.kind === "hundred") {
        v *= 100;
        j += 1;
      }
      emit(i, j, v);
      i = j;
      continue;
    }

    if (a.kind === "hundred") {
      let j = i + 1;
      let v = 100;
      const next = atoms[j];
      if (isWholeUnder100(next) && next.src !== "digit") {
        v += next.v;
        j += 1;
      }
      emit(i, j, v);
      i = j;
      continue;
    }

    // a.kind === "num"
    let j = i + 1;
    let v = a.v;
    if (Number.isInteger(v) && v < 100 && atoms[j]?.kind === "hundred") {
      v *= 100;
      j += 1;
      const tail = a.src === "en" ? englishTens(atoms, j) : null;
      const next = atoms[j];
      if (tail) {
        v += tail.v;
        j += tail.used;
      } else if (isWholeUnder100(next)) {
        v += next.v;
        j += 1;
      }
    } else if (a.src === "en") {
      const tens = englishTens(atoms, i)!;
      v = tens.v;
      j = i + tens.used;
      // "one fifty", "one forty five": the clinic shorthand for 150 and 145
      if (tens.used === 1 && (v === 1 || v === 2)) {
        const rest = englishTens(atoms, j);
        if (rest && rest.v >= 10) {
          v = v * 100 + rest.v;
          j += rest.used;
        }
      }
    }
    emit(i, j, v);
    i = j;
  }
  return toks;
}

/** Index of the first numeric token at or after `from`, within `reach` tokens. */
export function nextNum(toks: Tok[], from: number, reach: number, used?: Set<number>): number {
  for (let i = from; i < toks.length && i < from + reach; i++) {
    if (toks[i].num !== undefined && !used?.has(i)) return i;
  }
  return -1;
}
