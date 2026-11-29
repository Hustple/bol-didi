import { evaluateAlerts, isPlausible } from "../rules/alerts";
import { answerQuestion } from "../data/registers";
import { alertLines, echo, question, readback, rejection, SAY, savedLine } from "./speech";
import {
  FIELD_KEYS,
  type Extraction,
  type FieldKey,
  type FieldStatus,
  type Heard,
  type Line,
  type Patient,
  type Visit,
  type VisitValues,
} from "../types";

// The conversation, as a pure function: (state, what she said) → (new state,
// what to say back, whether to open the mic). No browser, no network, no clock
// of its own, so every branch can be tested.

export type Phase = "idle" | "confirming" | "asking" | "cancelling" | "saved";

export interface Draft {
  values: VisitValues;
  status: Record<FieldKey, FieldStatus>;
  transcript: string[];
}

export interface FlowState {
  phase: Phase;
  draft: Draft | null;
  /** The field she is being asked for. */
  pending: FieldKey | null;
  /** The fields just read back, waiting for a yes or no. */
  reading: FieldKey[];
  /** Gap questions asked for this visit. */
  asked: number;
  /** Failed attempts at the current question. */
  retries: number;
  /** Utterances in a row that produced nothing. Two switches to guided mode. */
  misses: number;
  /** Where to return if she decides not to cancel. */
  resume: Phase | null;
}

export interface FlowContext {
  today: string;
  patients: Patient[];
  visits: Visit[];
  now: number;
  newId: () => string;
}

export interface Outcome {
  state: FlowState;
  say: Line[];
  /** Open the mic for a reply once the app has finished speaking. */
  listen: boolean;
  saved?: Visit;
  newPatient?: Patient;
}

/** Below this, a field is shown amber and never treated as certain. */
export const CONFIDENT = 0.7;
/** Every empty field gets asked once; "pata nahi" moves on. */
const MAX_GAP_QUESTIONS = FIELD_KEYS.length;
/**
 * Answers that are echoed back in passing instead of getting their own
 * "sahi hai?" turn. The numbers that drive alerts and dates always get one.
 */
const QUICK: FieldKey[] = ["weight", "symptoms", "ifa"];

export function initialState(): FlowState {
  return { phase: "idle", draft: null, pending: null, reading: [], asked: 0, retries: 0, misses: 0, resume: null };
}

function emptyDraft(): Draft {
  const status = Object.fromEntries(FIELD_KEYS.map((k) => [k, "empty"])) as Record<FieldKey, FieldStatus>;
  return { values: {}, status, transcript: [] };
}

function mentions(ex: Extraction, field: FieldKey): boolean {
  switch (field) {
    case "symptoms":
      // An empty list is a report too: "no symptoms".
      return ex.symptoms !== undefined || (ex.notSymptoms?.length ?? 0) > 0;
    case "ifa":
      return ex.ifa !== undefined;
    default:
      return ex[field] !== undefined;
  }
}

/**
 * Fold one utterance into the draft. A value that is impossible is dropped
 * and reported as rejected, so it gets asked again instead of saved.
 */
function merge(draft: Draft, ex: Extraction, today: string): { draft: Draft; changed: FieldKey[]; rejected: FieldKey[] } {
  const values: VisitValues = { ...draft.values };
  const status = { ...draft.status };
  const changed: FieldKey[] = [];
  const rejected: FieldKey[] = [];

  for (const field of FIELD_KEYS) {
    if (!mentions(ex, field)) continue;
    const grade: FieldStatus = (ex.confidence[field] ?? 0) >= CONFIDENT ? "heard" : "unsure";

    if (field === "symptoms") {
      const set = new Set(values.symptoms ?? []);
      ex.symptoms?.forEach((s) => set.add(s));
      ex.notSymptoms?.forEach((s) => set.delete(s));
      values.symptoms = [...set];
      status.symptoms = grade;
      changed.push(field);
      continue;
    }

    if (!isPlausible(field, ex, today)) {
      delete values[field];
      if (field === "name") {
        delete values.patientId;
        delete values.nameEn;
      }
      status[field] = "empty";
      rejected.push(field);
      continue;
    }

    if (field === "name") {
      values.name = ex.name;
      values.nameEn = ex.nameEn;
      values.patientId = ex.patientId;
    } else if (field === "month") values.month = ex.month;
    else if (field === "bp") values.bp = ex.bp;
    else if (field === "weight") values.weight = ex.weight;
    else if (field === "ifa") values.ifa = ex.ifa;
    else if (field === "nextVisit") values.nextVisit = ex.nextVisit;
    status[field] = grade;
    changed.push(field);
  }
  return { draft: { ...draft, values, status }, changed, rejected };
}

function confirmFields(state: FlowState, draft: Draft, fields: FieldKey[], before: Line[] = []): Outcome {
  return {
    state: { ...state, phase: "confirming", draft, reading: fields, pending: null, retries: 0, misses: 0 },
    say: [...before, readback(draft.values, fields)],
    listen: true,
  };
}

function askField(state: FlowState, draft: Draft, field: FieldKey, before: Line[] = [], retry = false): Outcome {
  return {
    state: { ...state, phase: "asking", draft, pending: field, reading: [], misses: 0 },
    say: [...before, question(field, retry)],
    listen: true,
  };
}

/** Ask for the next empty field, or file the visit once nothing is left to ask. */
function advance(state: FlowState, draft: Draft, ctx: FlowContext, before: Line[] = []): Outcome {
  const missing = FIELD_KEYS.find((f) => draft.status[f] === "empty");
  if (missing && state.asked < MAX_GAP_QUESTIONS) {
    return askField({ ...state, asked: state.asked + 1, retries: 0 }, draft, missing, before);
  }
  const status = { ...draft.status };
  FIELD_KEYS.forEach((f) => {
    if (status[f] === "empty") status[f] = "pending";
  });
  return finalize(state, { ...draft, status }, ctx, before);
}

function finalize(state: FlowState, draft: Draft, ctx: FlowContext, before: Line[]): Outcome {
  const v = draft.values;
  const alerts = evaluateAlerts(v);
  const known = v.patientId ? ctx.patients.find((p) => p.id === v.patientId) : undefined;
  const newPatient: Patient | undefined =
    !known && v.name
      ? { id: ctx.newId(), name: v.name, nameEn: v.nameEn ?? v.name, village: "", month: v.month, nextDue: v.nextVisit }
      : undefined;

  const visit: Visit = {
    ...v,
    id: ctx.newId(),
    patientId: known?.id ?? newPatient?.id ?? "unknown",
    name: v.name ?? "—",
    nameEn: known?.nameEn ?? v.nameEn ?? v.name,
    date: ctx.today,
    createdAt: ctx.now,
    alerts,
    pendingFields: FIELD_KEYS.filter((f) => draft.status[f] === "pending"),
    transcript: draft.transcript,
  };

  return {
    state: { ...initialState(), phase: "saved", draft },
    say: [...before, ...alertLines(alerts), savedLine(v)],
    listen: false,
    saved: visit,
    newPatient,
  };
}

function startVisit(heard: Heard, ctx: FlowContext): Outcome {
  const fresh = emptyDraft();
  fresh.transcript = [heard.text];
  const { draft, changed, rejected } = merge(fresh, heard.extraction, ctx.today);
  const base = { ...initialState() };
  if (changed.length) return confirmFields(base, draft, changed);
  // Everything she said was impossible (say, "BP 15 by 95"): say so and ask again.
  return askField({ ...base, asked: 1 }, draft, rejected[0], [rejection(rejected[0], heard.extraction, ctx.today)]);
}

function fromRest(state: FlowState, heard: Heard, ctx: FlowContext): Outcome {
  // "Who do I visit tomorrow?" names a day, but it is a question, not a visit.
  const dayOnly = FIELD_KEYS.every((f) => f === "nextVisit" || !mentions(heard.extraction, f));
  const hasFields = FIELD_KEYS.some((f) => mentions(heard.extraction, f));
  if (hasFields && !(heard.intent === "question" && dayOnly)) return startVisit(heard, ctx);

  if (heard.intent === "question") {
    return { state: { ...state, misses: 0 }, say: [answerQuestion(heard.text, ctx)], listen: false };
  }

  const misses = state.misses + 1;
  if (misses >= 2) {
    // Two failures in a row: stop asking her to repeat a whole sentence.
    const draft = emptyDraft();
    return askField({ ...initialState(), asked: 1 }, draft, "name", [SAY.guided]);
  }
  return { state: { ...state, misses }, say: [SAY.unclear], listen: false };
}

function fromConfirming(state: FlowState, heard: Heard, ctx: FlowContext): Outcome {
  const draft = state.draft!;
  const hasFields = FIELD_KEYS.some((f) => mentions(heard.extraction, f));

  // A correction, with or without "nahi" in front. Only what she named changes.
  if (hasFields) {
    const noted: Draft = { ...draft, transcript: [...draft.transcript, heard.text] };
    const { draft: next, changed, rejected } = merge(noted, heard.extraction, ctx.today);
    if (changed.length) return confirmFields(state, next, changed);
    return askField({ ...state, retries: 1 }, next, rejected[0], [rejection(rejected[0], heard.extraction, ctx.today)]);
  }

  if (heard.intent === "yes") {
    const status = { ...draft.status };
    FIELD_KEYS.forEach((f) => {
      if (status[f] === "heard" || status[f] === "unsure") status[f] = "confirmed";
    });
    return advance(state, { ...draft, status }, ctx);
  }

  if (heard.intent === "no") {
    return { state: { ...state, retries: 0 }, say: [SAY.whatChange], listen: true };
  }

  // Background voices or silence: repeat the question once, then wait for her.
  if (state.retries === 0 && heard.text.trim()) {
    return { state: { ...state, retries: 1 }, say: [SAY.yesNo], listen: true };
  }
  return { state, say: [], listen: false };
}

function fromAsking(state: FlowState, heard: Heard, ctx: FlowContext): Outcome {
  const draft = state.draft!;
  const field = state.pending!;
  const giveUp = (before: Line[]) => {
    const status = { ...draft.status, [field]: "pending" as FieldStatus };
    return advance({ ...state, pending: null }, { ...draft, status }, ctx, before);
  };
  const askAgain = (before: Line[], retry: boolean) =>
    state.retries >= 1
      ? giveUp([SAY.later])
      : askField({ ...state, retries: state.retries + 1 }, draft, field, before, retry);

  if (heard.intent === "skip") return giveUp([SAY.later]);

  // A plain yes or no is a complete answer to two of the questions.
  let ex = heard.extraction;
  if (!mentions(ex, field)) {
    if (field === "ifa" && (heard.intent === "yes" || heard.intent === "no")) {
      ex = { ...ex, ifa: heard.intent === "yes", confidence: { ...ex.confidence, ifa: 0.9 } };
    } else if (field === "symptoms" && heard.intent === "no") {
      ex = { ...ex, symptoms: [], confidence: { ...ex.confidence, symptoms: 0.9 } };
    } else if (field === "symptoms" && heard.intent === "yes") {
      // "Any symptoms?" "Yes." So ask which.
      if (state.retries >= 1) return giveUp([SAY.later]);
      return { state: { ...state, retries: state.retries + 1 }, say: [SAY.whichSymptom], listen: true };
    }
  }

  if (FIELD_KEYS.some((f) => mentions(ex, f))) {
    const noted: Draft = { ...draft, transcript: [...draft.transcript, heard.text] };
    const { draft: next, changed, rejected } = merge(noted, ex, ctx.today);
    if (changed.length && changed.every((f) => QUICK.includes(f))) {
      // Weight, symptoms and iron tablets: acknowledge and keep moving.
      const status = { ...next.status };
      changed.forEach((f) => {
        status[f] = "confirmed";
      });
      return advance({ ...state, pending: null }, { ...next, status }, ctx, [echo(next.values, changed)]);
    }
    if (changed.length) return confirmFields(state, next, changed);
    if (rejected.includes(field)) return askAgain([rejection(field, ex, ctx.today)], false);
  }

  if (!heard.text.trim()) return { state, say: [], listen: false };
  return askAgain([], true);
}

function fromCancelling(state: FlowState, heard: Heard): Outcome {
  if (heard.intent === "yes") {
    return { state: initialState(), say: [SAY.cancelled], listen: false };
  }
  const draft = state.draft!;
  const back: FlowState = { ...state, phase: state.resume ?? "confirming", resume: null };
  const again = back.phase === "asking" && back.pending ? question(back.pending) : readback(draft.values, back.reading);
  return { state: back, say: [SAY.keptGoing, again], listen: true };
}

/** Advance the conversation by one utterance. */
export function step(state: FlowState, heard: Heard, ctx: FlowContext): Outcome {
  const midVisit = state.phase === "confirming" || state.phase === "asking";
  if (heard.intent === "cancel" && midVisit && state.draft) {
    return { state: { ...state, phase: "cancelling", resume: state.phase }, say: [SAY.cancelAsk], listen: true };
  }
  switch (state.phase) {
    case "confirming":
      return fromConfirming(state, heard, ctx);
    case "asking":
      return fromAsking(state, heard, ctx);
    case "cancelling":
      return fromCancelling(state, heard);
    default:
      return fromRest(state, heard, ctx);
  }
}
