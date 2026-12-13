import { daysBetween } from "../extract/dates";
import type { Alert, FieldKey, SymptomCode, VisitValues } from "../types";

// Every threshold in this file is a fixed rule in code. The language model is
// never asked whether a woman is in danger.
//
// These values are illustrative for a prototype. A real deployment must take
// them from the programme's own antenatal protocol.
export const LIMITS = {
  systolic: { min: 70, max: 250 },
  diastolic: { min: 40, max: 140 },
  month: { min: 1, max: 9 },
  weightKg: { min: 30, max: 150 },
  nextVisitWithinDays: 150,
  highBp: { sys: 140, dia: 90 },
  severeBp: { sys: 160, dia: 110 },
} as const;

/**
 * Is this value possible at all? An impossible value is treated as misheard
 * and asked again, never saved.
 */
export function isPlausible(field: FieldKey, v: VisitValues, today: string): boolean {
  switch (field) {
    case "bp": {
      if (!v.bp) return false;
      const { sys, dia } = v.bp;
      return (
        sys >= LIMITS.systolic.min &&
        sys <= LIMITS.systolic.max &&
        dia >= LIMITS.diastolic.min &&
        dia <= LIMITS.diastolic.max &&
        dia < sys
      );
    }
    case "month":
      return v.month !== undefined && Number.isInteger(v.month) && v.month >= LIMITS.month.min && v.month <= LIMITS.month.max;
    case "weight":
      return v.weight !== undefined && v.weight >= LIMITS.weightKg.min && v.weight <= LIMITS.weightKg.max;
    case "nextVisit": {
      if (!v.nextVisit || !/^\d{4}-\d{2}-\d{2}$/.test(v.nextVisit)) return false;
      const gap = daysBetween(today, v.nextVisit);
      return gap >= 0 && gap <= LIMITS.nextVisitWithinDays;
    }
    case "name":
      return !!v.name && v.name.trim().length >= 2;
    default:
      return true;
  }
}

/** Symptoms that turn a high BP into an urgent referral. */
const DANGER_SIGNS: SymptomCode[] = ["swelling", "headache", "blurred_vision"];

/**
 * Danger signs on the Mother and Child Protection Card (MoHFW) that send her
 * to hospital at once, whatever her BP.
 */
export const HOSPITAL_NOW: SymptomCode[] = ["convulsions", "leaking_water", "reduced_movement"];

/** The danger rules. Order matters: the most urgent alert is spoken first. */
export function evaluateAlerts(v: VisitValues): Alert[] {
  const alerts: Alert[] = [];
  const symptoms = v.symptoms ?? [];
  const signs = DANGER_SIGNS.filter((s) => symptoms.includes(s));

  if (v.bp) {
    const { sys, dia } = v.bp;
    const bp = { sys, dia };
    const severe = sys >= LIMITS.severeBp.sys || dia >= LIMITS.severeBp.dia;
    const high = sys >= LIMITS.highBp.sys || dia >= LIMITS.highBp.dia;
    if (severe) alerts.push({ code: "bp_severe", level: "urgent", bp });
    else if (high && signs.length) alerts.push({ code: "bp_high_with_signs", level: "urgent", bp, signs });
    else if (high) alerts.push({ code: "bp_high", level: "refer", bp });
  }

  if (symptoms.includes("bleeding")) alerts.push({ code: "bleeding", level: "urgent" });
  const now = HOSPITAL_NOW.filter((s) => symptoms.includes(s));
  if (now.length) alerts.push({ code: "danger_sign", level: "urgent", signs: now });
  if (symptoms.includes("fever")) alerts.push({ code: "fever", level: "refer" });
  if (v.ifa === false) alerts.push({ code: "ifa_missed", level: "advise" });

  return alerts;
}

export function needsReferral(alerts: Alert[]): boolean {
  return alerts.some((a) => a.level === "urgent" || a.level === "refer");
}
