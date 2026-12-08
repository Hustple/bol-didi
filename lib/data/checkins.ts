import { daysBetween } from "../extract/dates";
import type { SymptomCode, Visit } from "../types";

/*
  The woman's check-in between visits. In the pilot an automatic phone call
  (IVR: press 1 for yes, 2 for no) asks her the danger signs from the MCP
  card; in the demo the same questions run on a web page (/checkin). A "yes"
  puts her at the top of the ASHA's list. Stored on the phone under
  boldidi.checkins, apart from the register, because it is her answer, not
  a visit.
*/

/** The questions, in the order asked. Every one is a danger sign the alert rules already know. */
export const CHECKIN_SIGNS = ["bleeding", "headache", "blurred_vision", "swelling", "fever", "abdominal_pain"] as const satisfies readonly SymptomCode[];
export type CheckinSign = (typeof CHECKIN_SIGNS)[number];

/** Signs that mean "call her now", not "see her first today". */
const CALL_NOW: ReadonlySet<SymptomCode> = new Set<SymptomCode>(["bleeding", "blurred_vision"]);
/** A check-in older than this has been overtaken by events. */
const FRESH_DAYS = 3;

export interface Checkin {
  id: string;
  patientId: string;
  /** ISO date she answered. */
  date: string;
  at: number;
  /** The signs she said yes to. Empty: all well. */
  said: CheckinSign[];
}

export interface Flag {
  checkin: Checkin;
  level: "call" | "see";
}

/**
 * Women whose latest check-in reported a danger sign in the last three days
 * and who haven't had a visit since. Call-now first, then newest.
 */
export function flaggedCheckins(checkins: Checkin[], visits: Visit[], today: string): Flag[] {
  const latest = new Map<string, Checkin>();
  for (const c of checkins) {
    const prev = latest.get(c.patientId);
    if (!prev || c.at > prev.at) latest.set(c.patientId, c);
  }
  const flags: Flag[] = [];
  for (const c of latest.values()) {
    if (!c.said.length) continue;
    const age = daysBetween(c.date, today);
    if (age < 0 || age > FRESH_DAYS) continue;
    // A visit after the check-in has dealt with it.
    if (visits.some((v) => v.patientId === c.patientId && v.createdAt > c.at)) continue;
    flags.push({ checkin: c, level: c.said.some((s) => CALL_NOW.has(s)) ? "call" : "see" });
  }
  return flags.sort((a, b) => (a.level === b.level ? b.checkin.at - a.checkin.at : a.level === "call" ? -1 : 1));
}

const STORE = "boldidi.checkins";
export const CHECKIN_STORE = STORE;

export function loadCheckins(): Checkin[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(STORE) ?? "[]") as unknown;
    return Array.isArray(v) ? (v as Checkin[]).filter((c) => typeof c?.patientId === "string" && Array.isArray(c?.said)) : [];
  } catch {
    return [];
  }
}

export function saveCheckin(c: Checkin): void {
  try {
    window.localStorage.setItem(STORE, JSON.stringify([...loadCheckins(), c].slice(-500)));
  } catch {
    // Storage blocked: the answer is lost, and the page says nothing was sent.
  }
}
