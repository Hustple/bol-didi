import { key, normalize, wordSet } from "../extract/normalize";
import { tokenize } from "../extract/numbers";
import { each } from "../i18n";
import type { Heard } from "../types";
import type { FlowState, Outcome } from "./machine";
import { question, QUIET_ON } from "./speech";

/** A phrase word as the parser sees it: "नाव" and "naam" become the same word. */
const word = (w: string) => tokenize(w)[0]?.sq ?? key(w);

const QUIET = wordSet("chup", "quiet", "silent", "mute", "चुप");

const HELP = wordSet("hello", "hi", "hey", "namaste", "namaskar", "help", "madad", "sahayata", "नमस्ते", "नमस्कार", "मदद", "मदत", "हेलो", "हैलो");
const HELP_PHRASES: string[][] = [
  ["who", "are", "you"], ["what", "can", "you"], ["what", "do", "you"], ["how", "does", "this"], ["how", "to", "use"],
  ["kaun", "ho"], ["kya", "kar", "sakti"], ["kaise", "chalta"], ["कौन", "हो"], ["क्या", "कर", "सकती"],
  ["your", "name"], ["tumhara", "naam"], ["तुम्हारा", "नाम"], ["तुझं", "नाव"], ["कशी", "आहेस"], ["कसे", "आहात"],
  ["how", "are", "you"], ["kaise", "ho"], ["कैसी", "हो"], ["कैसे", "हो"], ["kaun", "आहेस"], ["kaun", "आहात"], ["काय", "करू", "शकते"],
].map((p) => p.map(word));

const START_PHRASES: string[][] = [
  ["start", "over"], ["start", "again"], ["phir", "se"], ["fir", "se"], ["फिर", "से"],
  ["new", "visit"], ["nayi", "visit"], ["naya", "visit"], ["नई", "विजिट"], ["नया", "विजिट"], ["नवीन", "व्हिजिट"],
].map((p) => p.map(key));

const REPEAT_PHRASES: string[][] = [
  ["repeat"], ["say", "again"], ["say", "that", "again"], ["what", "did", "you", "say"], ["come", "again"], ["pardon"],
  ["phir", "se", "bolo"], ["fir", "se", "bolo"], ["dobara", "bolo"], ["kya", "bola"], ["kya", "kaha"],
  ["फिर", "से", "बोलो"], ["दोबारा", "बोलो"], ["क्या", "बोला"], ["क्या", "कहा"], ["रिपीट"],
  ["पुन्हा", "सांगा"], ["पुन्हा", "सांग"], ["पुन्हा", "बोला"], ["काय", "म्हणालात"], ["काय", "म्हणाली"],
].map((p) => p.map(word));

/** "Again" and "say / tell" in the other languages: "আবার বলো", "మళ్ళీ చెప్పు", "ਦੁਬਾਰਾ ਦੱਸੋ". */
const AGAIN = wordSet("আবার", "మళ్ళీ", "మళ్లీ", "மீண்டும்", "மறுபடி", "ફરી", "ફરીથી", "ಮತ್ತೆ", "ಮರಳಿ", "വീണ്ടും", "ਦੁਬਾਰਾ", "ਫਿਰ", "ਫੇਰ");
const SAY_IT = wordSet(
  "বলো", "বলুন", "বল", "చెప్పు", "చెప్పండి", "சொல்லு", "சொல்லுங்கள்", "சொல்லுங்க", "કહો", "બોલો", "કહે",
  "ಹೇಳು", "ಹೇಳಿ", "പറയൂ", "പറയു", "പറ", "ਦੱਸੋ", "ਬੋਲੋ", "ਦੱਸ",
);

/** "Repeat", "phir se bolo", "पुन्हा सांगा": say the last reply again. */
export function isRepeat(text: string): boolean {
  const sq = tokenize(text).map((t) => t.sq);
  const raw = normalize(text).split(" ");
  if (raw.length <= 3 && raw.some((w) => AGAIN.has(w)) && raw.some((w) => SAY_IT.has(w))) return true;
  return sq.length <= 6 && REPEAT_PHRASES.some((p) => has(sq, p));
}

/** "Start over", "nayi visit": she wants a fresh visit. */
export function isStartOver(text: string): boolean {
  const sq = tokenize(text).map((t) => t.sq);
  return sq.length <= 4 && START_PHRASES.some((p) => has(sq, p));
}

const has = (sq: string[], p: string[]) => sq.some((_, i) => p.every((w, j) => sq[i + j] === w));

/** Greetings in the other eight languages, as she would open. */
const GREETING = wordSet(
  "নমস্কার", "নমস্তে", "హలో", "నమస్కారం", "నమస్తే", "வணக்கம்", "નમસ્તે", "નમસ્કાર", "ನಮಸ್ಕಾರ", "ನಮಸ್ತೆ",
  "നമസ്കാരം", "നമസ്തേ", "ਨਮਸਤੇ", "ਅਕਾਲ", "ਸਤਿ",
);
/** "You", so "who are you" reads in every language: "kaun" + one of these. */
const YOU = wordSet(
  "you", "tum", "aap", "तुम", "आप", "तू", "तुम्ही", "তুমি", "আপনি", "তুই", "నువ్వు", "మీరు", "நீ", "நீங்கள்", "நீங்க",
  "તું", "તમે", "ನೀನು", "ನೀವು", "നീ", "നിങ്ങൾ", "ਤੁਸੀਂ", "ਤੂੰ", "ਤੁਸੀ",
);

/** "Hello", "help", "who are you?": tell her what she can say. */
export function isHelp(text: string): boolean {
  const toks = tokenize(text);
  const sq = toks.map((t) => t.sq);
  const raw = normalize(text).split(" ");
  if (sq.length <= 4 && (sq.some((w) => HELP.has(w)) || raw.some((w) => GREETING.has(w)))) return true;
  if (sq.length <= 4 && sq.includes(word("kaun")) && (raw.some((w) => YOU.has(w)) || sq.some((w) => YOU.has(w)))) return true;
  return HELP_PHRASES.some((p) => has(sq, p));
}

export const HELP_LINE = { text: each((p) => p.help) };

export function hasWord(text: string, words: Set<string>): boolean {
  return tokenize(text).some((t) => words.has(t.sq));
}

/**
 * The outcome for a command, or null when the sentence isn't one.
 * `onlyNameOrDay`: nothing in it but a name and perhaps a day.
 */
export function runCommand(heard: Heard, rest: FlowState, onlyNameOrDay: boolean): Outcome | null {
  const ex = heard.extraction;
  const idle = { ...rest, misses: 0 };

  if (onlyNameOrDay && !ex.patientId && isHelp(heard.text)) return { state: idle, say: [HELP_LINE], listen: false };

  // "Start over", "phir se": ready for a name.
  if (onlyNameOrDay && !ex.name && START_PHRASES.some((p) => has(tokenize(heard.text).map((t) => t.sq), p))) {
    return { state: idle, say: [question("name")], listen: true };
  }

  // "Chup": replies go to the screen. Short, and nothing else in it.
  if (onlyNameOrDay && !ex.name && tokenize(heard.text).length <= 4 && hasWord(heard.text, QUIET)) {
    return { state: idle, say: [QUIET_ON], listen: false, quiet: true };
  }

  return null;
}
