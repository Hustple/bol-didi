import { wordSet } from "../extract/normalize";
import { tokenize } from "../extract/numbers";
import type { Heard } from "../types";
import type { FlowState, Outcome } from "./machine";
import { QUIET_ON } from "./speech";

const QUIET = wordSet("chup", "quiet", "silent", "mute", "चुप");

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

  // "Chup": replies go to the screen. Short, and nothing else in it.
  if (onlyNameOrDay && !ex.name && tokenize(heard.text).length <= 4 && hasWord(heard.text, QUIET)) {
    return { state: idle, say: [QUIET_ON], listen: false, quiet: true };
  }

  return null;
}
