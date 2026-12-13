import { answerQuestion, briefing, isBriefing } from "../data/registers";
import { key, wordSet } from "../extract/normalize";
import { each, longDate, personName } from "../i18n";
import { tokenize } from "../extract/numbers";
import { needsReferral } from "../rules/alerts";
import type { Heard, Patient } from "../types";
import type { FlowContext, FlowState, Outcome } from "./machine";
import { listed, question, noReferralLine, QUIET_ON, referralDoneLine, WHOSE_REFERRAL, whichLine } from "./speech";
import { FIELD_KEYS, type FieldKey } from "../types";

// Sentences that ask the app to do something rather than record a visit: the
// morning briefing, closing a referral, quiet mode, questions about the
// register. Each is tried in order; a sentence that carries visit fields never
// reaches here (see fromRest in machine.ts).

const WENT = wordSet("gayi", "gai", "gaye", "gaya", "pahunchi", "pahuchi", "went", "gone", "reached", "गई", "गयी", "गए", "गया", "पहुंची", "पहुँची");
const QUIET = wordSet("chup", "quiet", "silent", "mute", "चुप");

const HELP = wordSet("hello", "hi", "hey", "namaste", "namaskar", "help", "madad", "sahayata", "नमस्ते", "नमस्कार", "मदद", "हेलो", "हैलो");
const HELP_PHRASES: string[][] = [
  ["who", "are", "you"], ["what", "can", "you"], ["what", "do", "you"], ["how", "does", "this"], ["how", "to", "use"],
  ["kaun", "ho"], ["kya", "kar", "sakti"], ["kaise", "chalta"], ["कौन", "हो"], ["क्या", "कर", "सकती"],
].map((p) => p.map(key));

/** "Hello", "help", "who are you?": tell her what she can say. */
function isHelp(text: string): boolean {
  const sq = tokenize(text).map((t) => t.sq);
  if (sq.length <= 4 && sq.some((w) => HELP.has(w))) return true;
  return HELP_PHRASES.some((p) => sq.some((_, i) => p.every((w, j) => sq[i + j] === w)));
}

/** "What was Pooja's BP?", "Sunita ka pichla BP kya tha?": only with a name and no values. */
const LOOKUP = wordSet("what", "whats", "kya", "pichla", "pichli", "pichhla", "last", "previous", "kitna", "kitni", "क्या", "पिछला", "पिछली", "कितना", "कितनी");

const START_PHRASES: string[][] = [["start", "over"], ["start", "again"], ["new", "visit"], ["naya", "visit"], ["nayi", "visit"], ["phir", "se"], ["fir", "se"], ["नई", "विजिट"], ["फिर", "से"]].map((p) => p.map(key));

export const HELP_LINE = { text: each((p) => p.help) };

/** "What was Pooja's BP?": her latest visit, read from the register. */
export function lookupFor(patient: Patient, ctx: FlowContext, rest: FlowState): Outcome {
  const latest = ctx.visits.filter((v) => v.patientId === patient.id).sort((a, b) => b.createdAt - a.createdAt)[0];
  if (!latest) return { state: rest, say: [{ text: each((p, l) => p.noVisitYet(personName(l, patient))) }], listen: false };
  const fields = FIELD_KEYS.filter((f): f is FieldKey => f !== "name" && f !== "nextVisit" && latest[f] !== undefined);
  const said = listed(latest, fields);
  return {
    state: rest,
    say: [{ text: each((p, l) => `${p.lastVisit(personName(l, patient), longDate(latest.date, l))} ${said[l]}.`) }],
    listen: false,
  };
}

export function hasWord(text: string, words: Set<string>): boolean {
  return tokenize(text).some((t) => words.has(t.sq));
}

/** Close the referral raised at her latest visit, if it is still open. */
export function closeReferralFor(patient: Patient, ctx: FlowContext, rest: FlowState): Outcome {
  const latest = ctx.visits.filter((v) => v.patientId === patient.id).sort((a, b) => b.createdAt - a.createdAt)[0];
  if (!latest || !needsReferral(latest.alerts) || latest.referralClosed) {
    return { state: rest, say: [noReferralLine(patient)], listen: false };
  }
  return { state: rest, say: [referralDoneLine(patient)], listen: false, closed: { visitId: latest.id } };
}

/**
 * The outcome for a command, or null when the sentence isn't one.
 * `onlyNameOrDay`: nothing in it but a name and perhaps a day.
 */
export function runCommand(heard: Heard, ctx: FlowContext, rest: FlowState, onlyNameOrDay: boolean): Outcome | null {
  const ex = heard.extraction;
  const idle = { ...rest, misses: 0 };

  if (onlyNameOrDay && !ex.patientId && isHelp(heard.text)) return { state: idle, say: [HELP_LINE], listen: false };

  // "Start over", "nayi visit": ready for a name.
  const sq = tokenize(heard.text).map((t) => t.sq);
  if (onlyNameOrDay && !ex.name && START_PHRASES.some((p) => sq.some((_, i) => p.every((w, j) => sq[i + j] === w)))) {
    return { state: idle, say: [question("name")], listen: true };
  }

  const named = !!ex.patientId || (ex.nameChoices?.length ?? 0) > 1;
  if (onlyNameOrDay && named && !hasWord(heard.text, WENT) && hasWord(heard.text, LOOKUP)) return answer(heard, ctx, idle);

  // "Chup": replies go to the screen. Short, and nothing else in it.
  if (onlyNameOrDay && !ex.name && tokenize(heard.text).length <= 4 && hasWord(heard.text, QUIET)) {
    return { state: idle, say: [QUIET_ON], listen: false, quiet: true };
  }

  // "Pooja PHC gayi thi": the referred woman reached the facility.
  if (onlyNameOrDay && heard.intent !== "question" && hasWord(heard.text, WENT)) {
    if (ex.nameChoices && ex.nameChoices.length > 1) {
      const candidates = ex.nameChoices.map((id) => ctx.patients.find((p) => p.id === id)!).filter(Boolean);
      return {
        state: { ...idle, phase: "choosing", choices: candidates.map((c) => c.id), choiceFor: "close" },
        say: [whichLine(candidates)],
        listen: true,
      };
    }
    const patient = ex.patientId ? ctx.patients.find((p) => p.id === ex.patientId) : undefined;
    if (!patient) return { state: idle, say: [WHOSE_REFERRAL], listen: false };
    return closeReferralFor(patient, ctx, idle);
  }

  // "Aaj ka kaam batao": her plan for the day, read from the saved visits.
  if (onlyNameOrDay && !ex.name && isBriefing(heard.text)) {
    return { state: idle, say: [briefing(ctx)], listen: false };
  }

  return null;
}

/** A question about the register: "Kal kiske ghar jaana hai?", "What was Pooja's BP?" */
export function answer(heard: Heard, ctx: FlowContext, rest: FlowState): Outcome {
  const ex = heard.extraction;
  if (ex.nameChoices && ex.nameChoices.length > 1) {
    const candidates = ex.nameChoices.map((id) => ctx.patients.find((p) => p.id === id)).filter((p): p is Patient => !!p);
    return {
      state: { ...rest, misses: 0, phase: "choosing", choices: candidates.map((c) => c.id), choiceFor: "lookup" },
      say: [whichLine(candidates)],
      listen: true,
    };
  }
  const patient = ex.patientId ? ctx.patients.find((p) => p.id === ex.patientId) : undefined;
  if (patient) return lookupFor(patient, ctx, { ...rest, misses: 0 });
  return { state: { ...rest, misses: 0 }, say: [answerQuestion(heard.text, ctx)], listen: false };
}
