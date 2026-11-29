// Matching a spoken name across scripts. A Tamil engine writes Sunita Devi as
// "சுனிதா தேவி", a Telugu one as "సునీత దేవి", and the register has
// "सुनीता देवी" and "Sunita Devi". All of them reduce to the same sound key.

/** Bengali through Malayalam. Each block mirrors Devanagari's layout. */
const OTHER_INDIC = /[ঀ-ൿ]/;

/** Malayalam chillu letters are a consonant with a silent virama. */
const CHILLU: Record<string, string> = {
  "ൺ": "ണ്",
  "ൻ": "ന്",
  "ർ": "ര്",
  "ൽ": "ല്",
  "ൾ": "ള്",
  "ൿ": "ക്",
};

/** Move a word in any Brahmic script onto the Devanagari block, letter for letter. */
function toDevanagari(word: string): string {
  let out = "";
  for (const ch of word.normalize("NFC").replace(/[ൺ-ൿ]/g, (c) => CHILLU[c])) {
    const cp = ch.codePointAt(0)!;
    out += cp >= 0x0980 && cp < 0x0d80 ? String.fromCodePoint(0x0900 + (cp & 0x7f)) : ch;
  }
  return out;
}

// Consonants by where they are said. Voicing and aspiration collapse, because
// Tamil does not write them, and "c" and "s" merge because Tamil writes
// Sunita with ச. The dental and retroflex rows stay apart (t, T): every
// script writes that difference, and it keeps Geeta apart from words like கிட்ட.
const CONSONANT: Record<string, string> = {
  क: "k", ख: "k", ग: "k", घ: "k",
  च: "s", छ: "s", ज: "s", झ: "s", श: "s", ष: "s", स: "s",
  ट: "T", ठ: "T", ड: "T", ढ: "T",
  त: "t", थ: "t", द: "t", ध: "t",
  प: "p", फ: "p", ब: "p", भ: "p", व: "p",
  ङ: "n", ञ: "n", ण: "n", न: "n", ऩ: "n",
  म: "m", य: "y",
  र: "r", ऱ: "r",
  ल: "l", ळ: "l", ऴ: "l",
  ह: "h",
};

/** Vowel signs and independent vowels, by quality. Length is dropped: scripts and spellers disagree on it. */
const VOWEL: Record<string, string> = {
  "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ॆ": "e", "ै": "e", "ो": "o", "ॊ": "o", "ौ": "o", "ृ": "r",
  इ: "i", ई: "i", उ: "u", ऊ: "u", ए: "e", ऎ: "e", ऐ: "e", ओ: "o", ऒ: "o", औ: "o", ऋ: "r",
};

function keyDevanagari(word: string): string {
  let out = "";
  for (const ch of word) {
    if (ch === "ं") out += "n";
    else if (CONSONANT[ch]) out += CONSONANT[ch];
    else if (VOWEL[ch]) out += VOWEL[ch];
    else if ((ch === "अ" || ch === "आ") && !out) out += "a";
    // Everything else drops out: ā and the inherent vowel (scripts disagree
    // on both), the virama, nukta and visarga.
  }
  return out;
}

const LATIN: [RegExp, string][] = [
  [/aa/g, "a"], [/ee/g, "i"], [/oo/g, "u"], [/ai/g, "e"], [/au/g, "o"],
  [/chh|ch|jh|j|z|sh|c/g, "s"],
  [/kh|gh|q|g/g, "k"],
  [/th|dh|d/g, "t"],
  [/ph|bh|b|f|v|w/g, "p"],
];

function keyLatin(word: string): string {
  let w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return "";
  const initialA = w.startsWith("a");
  for (const [re, to] of LATIN) w = w.replace(re, to);
  // "a" stands for both ā and the inherent vowel, which the Indic side drops.
  return (initialA ? "a" : "") + w.replace(/a/g, "");
}

/**
 * A word's sound key: consonant classes and vowel qualities, in order, with
 * repeats collapsed. "Sunita", "सुनीता", "சுனிதா" and "సునీత" all give "sunit".
 */
export function soundKey(word: string): string {
  const deva = OTHER_INDIC.test(word) ? toDevanagari(word) : word;
  const raw = /[ऀ-ॿ]/.test(deva) ? keyDevanagari(deva) : keyLatin(deva);
  return raw.replace(/(.)\1+/g, "$1");
}

/** True for words written in a script other than Latin or Devanagari. */
export function isOtherIndic(word: string): boolean {
  return OTHER_INDIC.test(word);
}
