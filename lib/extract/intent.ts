import { key, wordSet } from "./normalize";
import { tokenize } from "./numbers";
import type { Intent } from "../types";

const YES = wordSet(
  "haan", "han", "ha", "hanji", "ji", "sahi", "theek", "thik", "yes", "yeah", "yep", "ok", "okay", "bilkul", "correct", "right", "sure", "fine",
  "हां", "हा", "जी", "सही", "ठीक", "बिल्कुल", "यस", "ओके", "होय",
);
/** Marathi "ho" is yes, but in Hindi it is "is", so it only counts on its own. */
const BARE_YES = wordSet("ho", "हो");
const NO = wordSet("nahi", "nahin", "nai", "galat", "no", "nope", "wrong", "incorrect", "none", "nothing", "नहीं", "नही", "गलत", "नो");
/** "na" is a tag question in Hindi ("hai na?"), so it only means no when it stands alone. */
const BARE_NO = wordSet("na", "ना");
const CANCEL = wordSet("radd", "cancel", "discard", "delete", "रद्द", "कैंसिल");
const SKIP_WORDS = wordSet("skip", "chhodo", "chodo", "छोड़ो", "छोड़", "स्किप");
const SKIP_PHRASES: string[][] = [
  ["pata", "nahi"], ["nahi", "pata"], ["malum", "nahi"], ["nahi", "malum"], ["baad", "mein"], ["baad", "me"],
  ["abhi", "nahi"], ["पता", "नहीं"], ["नहीं", "पता"], ["मालूम", "नहीं"], ["नहीं", "मालूम"], ["बाद", "में"], ["अभी", "नहीं"],
  ["rehne", "do"], ["rahne", "do"], ["रहने", "दो"], ["leave", "it"],
  ["dont", "know"], ["don", "t", "know"], ["do", "not", "know"], ["not", "sure"], ["no", "idea"], ["fill", "later"], ["ask", "later"],
].map((p) => p.map(key));
/** "band karo", "ruk jao": stop this visit. Two words, so "iron band hai" stays a denial. */
const CANCEL_PHRASES: string[][] = [
  ["band", "karo"], ["band", "kar", "do"], ["बंद", "करो"], ["बंद", "कर", "दो"],
].map((p) => p.map(key));
const QUESTION = wordSet(
  "kiske", "kiska", "kiski", "kinke", "kaun", "kitne", "kitni", "kitna", "kahan", "kab", "who", "whose", "whom", "how",
  "किसके", "किसका", "किसकी", "किनके", "कौन", "कितने", "कितनी", "कितना", "कहां", "कब",
);

/**
 * What kind of reply this is, before any fields are read out of it. The flow
 * decides what a "no" means; this only says it was one.
 */
export function detectIntent(text: string): Intent {
  const sq = tokenize(text).map((t) => t.sq);
  if (!sq.length) return "unclear";
  const hasPhrase = (p: string[]) => sq.some((_, i) => p.every((w, j) => sq[i + j] === w));

  if (sq.some((w) => CANCEL.has(w)) || CANCEL_PHRASES.some(hasPhrase)) return "cancel";
  if (sq.some((w) => SKIP_WORDS.has(w)) || SKIP_PHRASES.some(hasPhrase)) return "skip";
  if (sq.some((w) => QUESTION.has(w))) return "question";
  if (sq.some((w) => NO.has(w))) return "no";
  if (sq.length <= 2 && sq.some((w) => BARE_NO.has(w))) return "no";
  if (sq.some((w) => YES.has(w))) return "yes";
  if (sq.length <= 2 && sq.some((w) => BARE_YES.has(w))) return "yes";
  return "unclear";
}

/** Whether the utterance asks something ("kal kiske ghar jaana hai?"). */
export function isQuestion(text: string): boolean {
  return tokenize(text).some((t) => QUESTION.has(t.sq));
}
