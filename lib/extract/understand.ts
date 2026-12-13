import { detectIntent } from "./intent";
import { extractRules, hasAnyField, matchPatient, type RuleContext } from "./rules";
import type { Lang } from "../i18n/langs";
import type { Extraction, FieldKey, Heard, Intent } from "../types";

export interface UnderstandContext extends RuleContext {
  onModel?: (ms?: number) => void;
  onFallback?: () => void;
  phase: string;
  /** Ask the language model as well. False when no key is set. */
  useLlm: boolean;
  /** The language she chose to speak in. */
  lang: Lang;
}

const LLM_TIMEOUT_MS = 9_000;
/** Two readers disagreed: show it amber and let her settle it. */
const DISAGREED = 0.5;
/** Only the rule reader found it. */
const RULES_ONLY = 0.6;

function same(field: FieldKey, a: Extraction, b: Extraction): boolean {
  if (field === "bp") return a.bp?.sys === b.bp?.sys && a.bp?.dia === b.bp?.dia;
  if (field === "month") return a.month === b.month;
  if (field === "weight") return a.weight === b.weight;
  if (field === "nextVisit") return a.nextVisit === b.nextVisit;
  return true;
}

/**
 * Combine the two readers. The model's reading wins, but any number the rule
 * reader heard differently is marked uncertain, so a misheard BP is questioned
 * instead of trusted.
 */
export function reconcile(rules: Extraction, llm: Extraction, ctx: RuleContext): Extraction {
  const out: Extraction = { ...llm, confidence: { ...llm.confidence } };

  if (llm.name) {
    const known = matchPatient(llm.name, ctx.patients);
    if (known) {
      out.name = known.patient.name;
      out.nameEn = known.patient.nameEn;
      out.patientId = known.patient.id;
    }
  } else if (rules.patientId) {
    out.name = rules.name;
    out.nameEn = rules.nameEn;
    out.patientId = rules.patientId;
    out.confidence.name = rules.confidence.name;
  }

  const numeric: FieldKey[] = ["bp", "month", "weight", "nextVisit"];
  for (const field of numeric) {
    const inLlm = llm[field as "bp" | "month" | "weight" | "nextVisit"] !== undefined;
    const inRules = rules[field as "bp" | "month" | "weight" | "nextVisit"] !== undefined;
    if (inLlm && inRules && !same(field, llm, rules)) {
      out.confidence[field] = Math.min(out.confidence[field] ?? 1, DISAGREED);
    } else if (!inLlm && inRules) {
      if (field === "bp") out.bp = rules.bp;
      else if (field === "month") out.month = rules.month;
      else if (field === "weight") out.weight = rules.weight;
      else out.nextVisit = rules.nextVisit;
      out.confidence[field] = Math.min(rules.confidence[field] ?? RULES_ONLY, RULES_ONLY);
    }
  }

  if (!llm.symptoms && !llm.notSymptoms && (rules.symptoms || rules.notSymptoms)) {
    out.symptoms = rules.symptoms;
    out.notSymptoms = rules.notSymptoms;
    out.confidence.symptoms = RULES_ONLY;
  } else if (rules.symptoms?.length) {
    // A symptom the rules heard is never dropped because the model missed it:
    // bleeding or fits left out of the register is the worst mistake there is.
    // Only the model's explicit "not this" outweighs it, and then she is asked.
    const denied = new Set(llm.notSymptoms ?? []);
    const missed = rules.symptoms.filter((s) => !(llm.symptoms ?? []).includes(s) && !denied.has(s));
    if (missed.length) {
      out.symptoms = [...(llm.symptoms ?? []), ...missed];
      out.confidence.symptoms = Math.min(out.confidence.symptoms ?? 1, DISAGREED);
    }
    if (rules.symptoms.some((s) => denied.has(s))) out.confidence.symptoms = Math.min(out.confidence.symptoms ?? 1, DISAGREED);
  }
  if (llm.ifa === undefined && rules.ifa !== undefined) {
    out.ifa = rules.ifa;
    out.confidence.ifa = RULES_ONLY;
  } else if (llm.ifa !== undefined && rules.ifa !== undefined && llm.ifa !== rules.ifa) {
    out.confidence.ifa = Math.min(out.confidence.ifa ?? 1, DISAGREED);
  }
  return out;
}

/** Turn one utterance into an intent and register fields. */
export async function understand(text: string, ctx: UnderstandContext): Promise<Heard> {
  const rules = extractRules(text, ctx);
  const ruleIntent = detectIntent(text);
  const fromRules: Heard = { text, intent: ruleIntent, extraction: rules, source: "rules", trace: { rules } };
  if (!ctx.useLlm || !text.trim()) return fromRules;
  // A bare "haan" or "pata nahi" needs no model, and skipping it keeps the
  // spoken exchange quick. A "no" still goes to the model: it may carry a correction.
  const short = text.trim().split(/\s+/).length <= 4;
  if (short && !hasAnyField(rules) && (ruleIntent === "yes" || ruleIntent === "skip" || ruleIntent === "cancel")) {
    return fromRules;
  }

  try {
    const res = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        today: ctx.today,
        phase: ctx.phase,
        pending: ctx.hint ?? "none",
        lang: ctx.lang,
        patients: ctx.patients.map((p) => ({ name: p.name, nameEn: p.nameEn })),
      }),
      signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
    });
    if (!res.ok) { ctx.onFallback?.(); return { ...fromRules, trace: { rules, llmFailed: true } }; }
    const data = (await res.json()) as { intent: Intent; extraction: Extraction; processingMs?: number };
    ctx.onModel?.(data.processingMs);
    return {
      text,
      intent: data.intent !== "unclear" ? data.intent : ruleIntent,
      extraction: reconcile(rules, data.extraction, ctx),
      source: "llm+rules",
      trace: { rules, llm: data.extraction },
    };
  } catch {
    ctx.onFallback?.();
    // Slow or unreachable model: the rule reader's answer stands.
    return { ...fromRules, trace: { rules, llmFailed: true } };
  }
}
