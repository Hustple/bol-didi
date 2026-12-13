import { newbornSchedule } from "./newborn";
import type { Attempt } from "./store";
import { addDays, daysBetween } from "../extract/dates";
import { wordSet } from "../extract/normalize";
import { tokenize } from "../extract/numbers";
import { each, personName, type Pack } from "../i18n";
import { LIMITS, needsReferral } from "../rules/alerts";
import type { Line, Patient, Visit } from "../types";
import { flaggedCheckins, type Checkin } from "./checkins";

// One spoken visit, three registers. Each view below is derived from the same
// saved visits, which is the point: she records once.

export interface DueRow {
  patient: Patient;
  /** ISO date of the next visit, from her last visit or the seeded schedule. */
  due?: string;
  /** Negative when overdue. */
  inDays?: number;
  lastVisit?: Visit;
  attempt?: Attempt;
  newbornDay?: number;
}

/** Who to see next, soonest first. */
export function dueList(patients: Patient[], visits: Visit[], today: string, attempts: Attempt[] = []): DueRow[] {
  const rows = patients.map((patient) => {
    const mine = visits.filter((v) => v.patientId === patient.id).sort((a, b) => b.createdAt - a.createdAt);
    const lastVisit = mine[0];
    const newborn = patient.newborn;
    const milestone = newborn && newbornSchedule(newborn).find(item=>!item.done);
    const lastActivity = newborn ? newborn.completed.at(-1)?.at ?? newborn.recordedAt : lastVisit?.createdAt ?? 0;
    const attempt = attempts.filter(a => a.patientId === patient.id && a.at > lastActivity && a.revisit)
      .sort((a,b) => b.at - a.at)[0];
    const due = newborn ? milestone?.date : attempt?.revisit ?? (lastVisit ? lastVisit.nextVisit : patient.nextDue);
    return { patient, attempt, newbornDay:milestone?.day, due, lastVisit, inDays: due ? daysBetween(today, due) : undefined };
  });
  return rows.sort((a, b) => (a.inDays ?? 9999) - (b.inDays ?? 9999));
}

export interface MonthlyReport {
  /** yyyy-mm */
  month: string;
  visits: number;
  women: number;
  highBp: number;
  referrals: number;
  /** Referrals she confirmed were followed up. */
  referralsClosed: number;
  ifaNotTaken: number;
  withDangerSigns: number;
  incomplete: number;
}

/** The counts the monthly report asks for, for the month containing `today`. */
export function monthlyReport(visits: Visit[], today: string): MonthlyReport {
  const month = today.slice(0, 7);
  const mine = visits.filter((v) => v.date.startsWith(month));
  const isHigh = (v: Visit) => !!v.bp && (v.bp.sys >= LIMITS.highBp.sys || v.bp.dia >= LIMITS.highBp.dia);
  return {
    month,
    visits: mine.length,
    women: new Set(mine.map((v) => v.patientId)).size,
    highBp: mine.filter(isHigh).length,
    referrals: mine.filter((v) => needsReferral(v.alerts)).length,
    referralsClosed: mine.filter((v) => needsReferral(v.alerts) && v.referralClosed).length,
    ifaNotTaken: mine.filter((v) => v.ifa === false).length,
    withDangerSigns: mine.filter((v) => (v.symptoms?.length ?? 0) > 0).length,
    incomplete: mine.filter((v) => v.pendingFields.length > 0).length,
  };
}

const TODAY_WORDS = wordSet("aaj", "आज", "today");
const DAY_AFTER_WORDS = wordSet("parson", "parso", "परसों", "परसो");
const COUNT_WORDS = wordSet("kitne", "kitni", "kitna", "कितने", "कितनी", "कितना", "many");
const DAY = wordSet("day", "din", "दिन");
/** "How many are due today?" is about the due list, not about visits recorded. */
const DUE_WORDS = wordSet("due", "baaki", "baki", "jaana", "jana", "pending", "बाकी", "जाना");
/** "Who is high risk?", "Kitne referral baaki hain?" */
const RISK_WORDS = wordSet("risk", "risky", "khatra", "khatre", "danger", "referral", "referrals", "refer", "referred", "रेफर", "रेफरल", "खतरा", "खतरे", "धोका", "धोक्यात", "धोकादायक");
const AFTER = wordSet("after", "baad", "बाद");

/**
 * Answer a spoken question from the saved visits: "Kal kiske ghar jaana hai?"
 * Handles whose home is due on a given day and how many visits are recorded.
 */
/** "Who is high risk?", "kitne referral baaki hain?" */
/** "At risk" in Bengali to Punjabi, as a stem: "ঝুঁকিতে", "ప్రమాదంలో", "ஆபத்தில்". */
const RISK_STEMS = /ঝুঁকি|ঝুংকি|ঝুকি|বিপদ|ప్రమాద|ఆపద|ஆபத்|அபாய|જોખમ|ખતર|ಅಪಾಯ|അപകട|ਖ਼ਤਰ|ਖਤਰ/;

export function isRiskQuestion(text: string): boolean {
  return tokenize(text).some((t) => RISK_WORDS.has(t.sq)) || RISK_STEMS.test(text);
}

export function answerQuestion(text: string, ctx: { today: string; patients: Patient[]; attempts?: Attempt[]; visits: Visit[] }): Line {
  const sq = tokenize(text).map((t) => t.sq);
  const aboutToday = sq.some((w) => TODAY_WORDS.has(w));
  // "parson", or the English "day after tomorrow"
  const aboutDayAfter = sq.some((w, i) => DAY_AFTER_WORDS.has(w) || (DAY.has(w) && AFTER.has(sq[i + 1] ?? "")));

  if (sq.some((w) => RISK_WORDS.has(w)) || RISK_STEMS.test(text)) {
    const open = openReferrals(ctx);
    if (!open.length) return { text: each((p) => p.noReferrals) };
    return { text: each((p, l) => p.checkReferred(open.map((r) => personName(l, r.patient)))) };
  }

  if (aboutToday && sq.some((w) => COUNT_WORDS.has(w)) && !sq.some((w) => DUE_WORDS.has(w))) {
    const n = ctx.visits.filter((v) => v.date === ctx.today).length;
    return { text: each((p) => p.visitsToday(n)) };
  }

  const offset = aboutDayAfter ? 2 : aboutToday ? 0 : 1;
  const day = addDays(ctx.today, offset);
  const label = (p: Pack) => [p.dayWord.today, p.dayWord.tomorrow, p.dayWord.dayAfter][offset];
  const due = dueList(ctx.patients, ctx.visits, ctx.today, ctx.attempts).filter((r) => r.due === day);

  if (!due.length) return { text: each((p) => p.dueNone(label(p))) };
  return { text: each((p, l) => p.dueSome(label(p), due.map((r) => personName(l, r.patient)))) };
}

/** Women referred at their latest visit whose referral is not closed yet. */
export function openReferrals(ctx: { today: string; patients: Patient[]; visits: Visit[] }): DueRow[] {
  return dueList(ctx.patients, ctx.visits, ctx.today).filter((r) => r.lastVisit && needsReferral(r.lastVisit.alerts) && !r.lastVisit.referralClosed);
}

const WORK = wordSet("kaam", "work", "plan", "briefing", "schedule", "agenda", "काम", "प्लान");

/** "Aaj ka kaam batao": she is asking for her day, not recording a visit. */
export function isBriefing(text: string): boolean {
  return tokenize(text).some((t) => WORK.has(t.sq));
}

/**
 * Her morning briefing, spoken: whose home is due today, who is overdue, and
 * who still has an open referral, so she checks the woman actually went.
 */
export function briefing(ctx: { today: string; patients: Patient[]; attempts?: Attempt[]; visits: Visit[]; checkins?: Checkin[] }): Line {
  const rows = dueList(ctx.patients, ctx.visits, ctx.today, ctx.attempts);
  // A woman whose phone check-in reported a danger sign comes before everything else.
  const flags = flaggedCheckins(ctx.checkins ?? [], ctx.visits, ctx.today)
    .map((f) => ({ ...f, patient: ctx.patients.find((p) => p.id === f.checkin.patientId) }))
    .filter((f): f is typeof f & { patient: Patient } => !!f.patient);
  const due = rows.filter((r) => r.inDays === 0);
  const overdue = rows.filter((r) => r.inDays !== undefined && r.inDays < 0);
  const referred = openReferrals(ctx);
  return {
    text: each((p, l) => {
      const names = (list: DueRow[]) => list.map((r) => personName(l, r.patient)+(r.newbornDay ? " HBNC "+r.newbornDay : ""));
      const parts = flags.map((f) => {
        const said = f.checkin.said.map((c) => p.symptom[c]).join(", ");
        return f.level === "call" ? p.checkinCall(personName(l, f.patient), said) : p.checkinSee(personName(l, f.patient), said);
      });
      if (referred.length) parts.push(p.checkReferred(names(referred)));
      parts.push(due.length ? p.dueSome(p.dayWord.today, names(due)) : p.dueNone(p.dayWord.today));
      if (overdue.length) parts.push(p.overdue(names(overdue)));
      const incomplete = ctx.visits.filter(v => v.pendingFields.length).length;
      if (incomplete) parts.push(p.ui.reportIncomplete + " " + incomplete);
      return parts.join(" ");
    }),
  };
}
