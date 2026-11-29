import { daysBetween } from "../extract/dates";
import { each, longDate, personName, type Pack, type Text } from "../i18n";
import type { Lang } from "../i18n/langs";
import type { Alert, FieldKey, Line, VisitValues } from "../types";

// Everything the app says, built in every language at once. The words live in
// lib/i18n/packs; this file decides which words to use when.

export function fieldLabel(field: FieldKey): Text {
  return each((p) => p.field[field]);
}

/** How one field is written on the card, or null when it is empty. */
export function fieldValue(field: FieldKey, v: VisitValues): Text | null {
  switch (field) {
    case "name":
      return v.name ? each((_, l) => personName(l, v)) : null;
    case "month":
      return v.month !== undefined ? each((p) => p.ordinal(v.month!)) : null;
    case "bp":
      return v.bp ? each(() => `${v.bp!.sys}/${v.bp!.dia}`) : null;
    case "weight":
      return v.weight !== undefined ? each((p) => p.kg(v.weight!)) : null;
    case "symptoms":
      if (!v.symptoms) return null;
      if (!v.symptoms.length) return each((p) => p.noSymptoms);
      return each((p) => v.symptoms!.map((s) => p.symptom[s]).join(", "));
    case "ifa":
      if (v.ifa === undefined) return null;
      return each((p) => (v.ifa ? p.ifaTaking : p.ifaNotTaking));
    case "nextVisit":
      return v.nextVisit ? each((_, l) => longDate(v.nextVisit!, l)) : null;
  }
}

/** How one field is said aloud, in one language. */
function phrase(field: FieldKey, v: VisitValues, p: Pack, l: Lang): string | null {
  switch (field) {
    case "name":
      return v.name ? personName(l, v) : null;
    case "month":
      return v.month !== undefined ? p.monthOf(v.month) : null;
    case "bp":
      return v.bp ? p.sayBp(v.bp.sys, v.bp.dia) : null;
    case "weight":
      return v.weight !== undefined ? p.sayWeight(v.weight) : null;
    case "symptoms":
      if (!v.symptoms) return null;
      return v.symptoms.length ? v.symptoms.map((s) => p.symptom[s]).join(", ") : p.sayNoSymptoms;
    case "ifa":
      return v.ifa !== undefined ? p.sayIfa(v.ifa) : null;
    case "nextVisit":
      return v.nextVisit ? p.sayNextVisit(longDate(v.nextVisit, l)) : null;
  }
}

function phrases(v: VisitValues, fields: FieldKey[], p: Pack, l: Lang): string[] {
  return fields.map((f) => phrase(f, v, p, l)).filter((s): s is string => !!s);
}

/** One field said on its own, as when she taps a row of the card. */
export function fieldSpoken(field: FieldKey, v: VisitValues): Text | null {
  if (!fieldValue(field, v)) return null;
  return each((p, l) => {
    const said = phrase(field, v, p, l) ?? "";
    // "BP 150 over 95" already names itself; "Sunita Devi" does not.
    return field === "name" || field === "month" ? `${p.field[field]}, ${said}` : said;
  });
}

/** Read back only the named fields, then ask for a yes or no. */
export function readback(v: VisitValues, fields: FieldKey[]): Line {
  return { text: each((p, l) => p.readback(phrases(v, fields, p, l))) };
}

/** Acknowledge an answer that needs no separate yes or no, before moving on. */
export function echo(v: VisitValues, fields: FieldKey[]): Line {
  return { text: each((p, l) => p.echo(phrases(v, fields, p, l))) };
}

/** Why a value was not accepted, said before asking for it again. */
export function rejection(field: FieldKey, heard: VisitValues, today: string): Line {
  if (field === "nextVisit" && heard.nextVisit) {
    // In the past, or so close to a year out that she meant a day just gone.
    const gap = daysBetween(today, heard.nextVisit);
    const passed = gap < 0 || gap > 245;
    return { text: each((p) => (passed ? p.reject.pastDate : p.reject.farDate)) };
  }
  if (field === "bp" && heard.bp) {
    const { sys, dia } = heard.bp;
    return { text: each((p) => p.reject.bp(sys, dia)) };
  }
  if (field === "month") return { text: each((p) => p.reject.month) };
  if (field === "weight" && heard.weight !== undefined) {
    const kg = heard.weight;
    return { text: each((p) => p.reject.weight(kg)) };
  }
  return { text: each((p) => p.notCaught) };
}

export function question(field: FieldKey, retry = false): Line {
  return { text: each((p) => (retry ? `${p.notCaught} ${p.ask[field]}` : p.ask[field])) };
}

type SayKey = keyof Pack["say"];

export const SAY = Object.fromEntries(
  (["unclear", "guided", "whatChange", "whichSymptom", "yesNo", "later", "cancelAsk", "cancelled", "keptGoing"] as SayKey[]).map(
    (k) => [k, { text: each((p) => p.say[k]) }],
  ),
) as Record<SayKey, Line>;

export function savedLine(v: VisitValues): Line {
  return { text: each((p, l) => p.saved(v.name ? personName(l, v) : undefined)) };
}

/** An alert in every language. */
export function alertText(a: Alert): Text {
  return each((p) => {
    const bp = a.bp ?? { sys: 0, dia: 0 };
    switch (a.code) {
      case "bp_severe":
        return p.alert.bpSevere(bp.sys, bp.dia);
      case "bp_high_with_signs":
        return p.alert.bpHighSigns(p.and((a.signs ?? []).map((s) => p.symptom[s])));
      case "bp_high":
        return p.alert.bpHigh(bp.sys, bp.dia);
      case "bleeding":
        return p.alert.bleeding;
      case "fever":
        return p.alert.fever;
      case "ifa_missed":
        return p.alert.ifaMissed;
    }
  });
}

/** Alerts as spoken lines, with one call for attention before the first serious one. */
export function alertLines(alerts: Alert[]): Line[] {
  let called = false;
  return alerts.map((a) => {
    const serious = a.level !== "advise";
    const call = serious && !called;
    if (serious) called = true;
    const text = alertText(a);
    return {
      text: call ? each((p, l) => `${p.attention} ${text[l]}`) : text,
      tone: serious ? "alert" : "advise",
    };
  });
}
