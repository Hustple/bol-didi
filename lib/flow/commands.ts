import { key, wordSet } from "../extract/normalize";
import { tokenize } from "../extract/numbers";
import { each } from "../i18n";
import type { Heard } from "../types";
import type { FlowState, Outcome } from "./machine";
import { question, QUIET_ON } from "./speech";

const QUIET = wordSet("chup", "quiet", "silent", "mute", "चुप");

const HELP = wordSet("hello", "hi", "hey", "namaste", "namaskar", "help", "madad", "sahayata", "नमस्ते", "नमस्कार", "मदद", "हेलो", "हैलो");
const HELP_PHRASES: string[][] = [
  ["who", "are", "you"], ["what", "can", "you"], ["what", "do", "you"], ["how", "does", "this"], ["how", "to", "use"],
  ["kaun", "ho"], ["kya", "kar", "sakti"], ["kaise", "chalta"], ["कौन", "हो"], ["क्या", "कर", "सकती"],
  ["how", "are", "you"], ["kaise", "ho"], ["कैसी", "हो"], ["कैसे", "हो"], ["kaun", "आहेस"], ["kaun", "आहात"], ["काय", "करू", "शकते"],
].map((p) => p.map(key));

const START_PHRASES: string[][] = [
  ["start", "over"], ["start", "again"], ["phir", "se"], ["fir", "se"], ["फिर", "से"],
  ["new", "visit"], ["nayi", "visit"], ["naya", "visit"], ["नई", "विजिट"], ["नया", "विजिट"], ["नवीन", "व्हिजिट"],
].map((p) => p.map(key));

/** "Start over", "nayi visit": she wants a fresh visit. */
export function isStartOver(text: string): boolean {
  const sq = tokenize(text).map((t) => t.sq);
  return sq.length <= 4 && START_PHRASES.some((p) => has(sq, p));
}

const has = (sq: string[], p: string[]) => sq.some((_, i) => p.every((w, j) => sq[i + j] === w));

/** "Hello", "help", "who are you?": tell her what she can say. */
export function isHelp(text: string): boolean {
  const sq = tokenize(text).map((t) => t.sq);
  if (sq.length <= 4 && sq.some((w) => HELP.has(w))) return true;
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
