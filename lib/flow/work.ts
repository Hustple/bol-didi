import { newbornSchedule, type Newborn } from "../data/newborn";
import { dailySummary, openReferral, reasons, words, worklist, type Change } from "../data/work";
import { answerQuestion, briefing, dueList, isBriefing, isRiskQuestion } from "../data/registers";
import type { Attempt } from "../data/store";
import { addDays, parseDate } from "../extract/dates";
import { normalize } from "../extract/normalize";
import { tokenize } from "../extract/numbers";
import { matchPatients, pickChoice } from "../extract/rules";
import { each, longDate, PACKS, personName, shortDate } from "../i18n";
import { evaluateAlerts, isPlausible } from "../rules/alerts";
import { FIELD_KEYS, type FieldKey, type Heard, type Line, type Patient } from "../types";
import type { FlowContext, FlowState, Outcome } from "./machine";
import {
  alertLines,
  fieldSpoken,
  noReferralLine,
  placeName,
  question,
  readback,
  referralDoneLine,
  SAY,
  whichLine,
  WHOSE_REFERRAL,
} from "./speech";

type Action =
  | { kind: "birth"; record: Newborn }
  | { kind: "newborn"; complete: boolean }
  | { kind: "history"; field?: FieldKey }
  | { kind: "miss"; reason: Attempt["reason"]; revisit?: string }
  | { kind: "referral"; status?: Extract<Change, { kind: "follow" }>["status"] }
  | { kind: "fill"; visitId?: string }
  | { kind: "start" };

export type WorkTurn =
  | { kind: "choose"; action: Action }
  | { kind: "fill"; visitId: string; field: FieldKey }
  | { kind: "confirm"; patientId: string; change: Change | { kind: "close"; visitId: string }; prompt: Line };

const yes = (s: string) =>
  /^(yes|yes please|confirm|haan|han|haan ji|हां|जी हां|सही है)$/.test(s) ||
  Object.values(PACKS).some((p) => normalize(p.samples.yes) === s || normalize(p.ui.yes) === s);
const negative = /नही|मत |न गई|न पहुंच|\b(nahi[n]?|nai|na|no|not|never|didn t|hasn t|couldn t|didnt|hasnt|has not|could not)\b/;
const uncertain =
  /पूछ|लग रहा|मालूम|possibly|uncertain|शायद|पता नहीं|क्या|लगा|लगता|हो सकता|\b(maybe|might|probably|unsure|perhaps|shayad|pata|kya|if|did(?! not)|has she|think|sure)\b/;
const facility = /अस्पताल|हॉस्पिटल|पीएचसी|पी एच सी|केंद्र|\b(hospital|phc|chc|clinic|aspatal|asptal|facility)\b/;
const arrival = /गई|गयी|पहुंची|\b(gayi|gai|went|gone|reached|arrived|pahunchi|pahuchi)\b/;
const future = /जाएगी|जायेगी|जाना है|जाने वाली|पहुंचेगी|\b(will|plans?|going|jayegi|jaayegi|jana hai|tomorrow)\b/;
const missed =
  /नहीं मिली|नही मिली|नहीं थी|नहीं है घर|घर पर नहीं|घर पे नहीं|ताला|मना किया|नहीं उठाया|दोबारा जाना|फिर जाना|\b(absent|not (at )?home|unavailable|locked|declined|refused|no answer|didn t answer|reschedule|revisit|nahi[n]? (mili|thi|uthaya)|mana kiya|dobara jana)\b/;
const history = /पिछल|आखिरी|मागच|मागील|शेवटच|গত|শেষ|గత|చివరి|கடைசி|முந்தைய|છેલ્લ|ಕೊನೆಯ|ಹಿಂದಿನ|അവസാന|കഴിഞ്ഞ|ਪਿਛਲ|ਆਖਰੀ|कितना था|कितना थी|इतिहास|पुरानी|\b(history|previous|last|pich\w*|pichh\w*|kitna tha|aakhri)\b/;
const pending = /अधूर|बाकी एंट्री|\b(incomplete|pending entries|adh[uo]+ri|fill pending)\b/;
const summary = /हिसाब|सारांश|रिपोर्ट बनाओ|हैंडओवर|\b(hisa+b|summary|handover|daily report|day report|report banao)\b/;
/** "Send the report to the ANM", "रिपोर्ट एएनएम को भेज दो", "अहवाल एएनएमला पाठव": the day's summary, ready to share. */
const sendReport = (s: string) => /report|रिपोर्ट|अहवाल|हिसाब|hisab/.test(s) && /anm|एएनएम|भेज|bhej|send|share|पाठव|शेयर/.test(s);
const next = /अगला घर|पहले किस|\b(next house|next home|agla ghar|who.s next|who is next)\b/;
const ask = /कितन|कब|कौन|किसक|क्या|किती|कधी|कोण|काय|কী|কি |কত|ఏమిటి|ఎంత|என்ன|எவ்வளவு|શું|કેટલ|ಏನು|ಎಷ್ಟು|എന്ത്|എത്ര|ਕੀ|ਕਿੰਨ|\b(when|who|how|what|which|where|kab|kitn\w*|kaun|kiske|kya)\b/;
/**
 * Her words, and for Bengali to Malayalam also the parser's own words for them
 * ("বিপি" is also "bp", "কে" is also "kaun"), so the checks below read every language.
 */
export function withCanon(text: string): string {
  const s = normalize(text);
  return /[\u0980-\u0D7F]/.test(s) ? s + " " + tokenize(text).map((t) => t.sq).join(" ") : s;
}
const translatedArrival = (s: string) => /[\u0980-\u0D7F]|गेली/.test(s) && tokenize(s).some((t) => t.sq === "gayi");

/** A local work request needs neither a hosted extractor nor the patient roster sent to it. */
export function localRequest(text: string) {
  const s = withCanon(text);
  return (
    [
      ask,
      history,
      missed,
      pending,
      summary,
      /report|रिपोर्ट|अहवाल/,
      next,
      facility,
      /hbnc|newborn|नवजात|एचबीएनसी|delivery|delivered|gave birth|डिलीवरी|डिलिवरी|प्रसव|जन्म हुआ|new visit|नया विजिट|naya visit/,
    ].some((r) => r.test(s)) ||
    isBriefing(s) ||
    translatedArrival(s) ||
    text.includes("?")
  );
}

function fieldOf(s: string): FieldKey | undefined {
  if (/वजन|weight|wajan|vajan/.test(s)) return "weight";
  if (/बीपी|बी पी|\bb ?p\b|pressure/.test(s)) return "bp";
  if (/आयरन|गोली|गोळ्या|iron|ifa/.test(s)) return "ifa";
  if (/लक्षण|symptom/.test(s)) return "symptoms";
  if (/महीन|महिन|month|mahina/.test(s)) return "month";
  if (/अगली|पुढच|next visit|agli/.test(s)) return "nextVisit";
}

/** Distinguish a lookup from a dictated value such as "BP 120 by 80". */
export function historyQuestion(text: string): boolean {
  const s = withCanon(text);
  const asking = ask.test(s) || text.includes("?");
  return (
    (asking && (!!fieldOf(s) || history.test(s))) ||
    (history.test(s) && !/\d/.test(s) && /history|report|बताओ|batao|दिखाओ|show|tell me/.test(s))
  );
}

export function historyLine(person: Patient, field: FieldKey | undefined, ctx: FlowContext): Line {
  const { due, lastVisit } = dueList([person], ctx.visits, ctx.today, ctx.attempts)[0];
  const fields = field ? [field] : FIELD_KEYS.slice(1);
  const values = fields.map((f) => fieldSpoken(f, f === "nextVisit" ? { nextVisit: due } : (lastVisit ?? {})));
  const referred = ctx.visits.some((v) => v.patientId === person.id && openReferral(v));
  return {
    text: each((p, l) =>
      [
        personName(l, person),
        placeName(l, person),
        lastVisit && longDate(lastVisit.date, l),
        ...fields.map((f, i) => values[i]?.[l] ?? p.field[f] + " · " + p.ui.pending),
        referred && p.checkReferred([personName(l, person)]),
      ]
        .filter(Boolean)
        .join(". "),
    ),
  };
}

export function interruptForHistory(state: FlowState, heard: Heard, ctx: FlowContext, idle: FlowState): Outcome {
  const prior = state.historyReturn ?? state;
  const choosing = state.historyReturn && !historyQuestion(heard.text);
  const named = choosing
    ? ctx.patients.filter((p) => state.choices.includes(p.id))
    : matchPatients(heard.text, ctx.patients).map((hit) => hit.patient);
  // "What was her last weight?" in the middle of Rekha's visit: Rekha.
  const current = ctx.patients.find((p) => p.id === prior.draft?.values.patientId);
  const candidates = !choosing && !named.length && current ? [current] : named;
  const field = choosing ? state.historyField : fieldOf(withCanon(heard.text));
  const person = choosing ? pickChoice(heard.text, candidates) : candidates.length === 1 ? candidates[0] : undefined;
  const cancelled = choosing && heard.intent === "cancel";
  if (!person && candidates.length > 1 && !cancelled) {
    return {
      state: { ...idle, phase: "choosing", historyReturn: prior, historyField: field, choices: candidates.map((p) => p.id) },
      say: [whichLine(candidates)],
      listen: true,
    };
  }
  const answer = cancelled ? { text: each((_, l) => words(l).cancel) } : person ? historyLine(person, field, ctx) : SAY.unclear;
  // A guided prompt with no user data can be dismissed. A real visit must stay intact.
  if (!prior.work && prior.draft && !prior.draft.transcript.length && !Object.keys(prior.draft.values).length) {
    return { state: { ...idle, focus: person?.id }, say: [answer], listen: false };
  }
  const reminder =
    prior.work?.kind === "confirm"
      ? prior.work.prompt
      : prior.work?.kind === "fill"
        ? question(prior.work.field)
        : prior.phase === "cancelling"
          ? SAY.cancelAsk
          : prior.phase === "choosing"
            ? whichLine(ctx.patients.filter((p) => prior.choices.includes(p.id)))
            : prior.pending
              ? question(prior.pending)
              : prior.draft
                ? readback(prior.draft.values, prior.reading)
                : undefined;
  return { state: prior, say: reminder ? [answer, reminder] : [answer], listen: false };
}

export function workTurn(state: FlowState, heard: Heard, ctx: FlowContext, rest: FlowState): Outcome | null {
  const s = normalize(heard.text);
  const q = withCanon(heard.text);
  const turn = state.work;
  const reply = (line: Line, work?: WorkTurn): Outcome => ({ state: { ...rest, work }, say: [line], listen: !!work });
  const cancel = () => reply({ text: each((_, l) => words(l).cancel) });
  if (turn && (heard.intent === "cancel" || s === "cancel")) return cancel();
  if (turn?.kind === "confirm") {
    if (heard.text.includes("?") || !yes(s))
      return heard.intent === "no" || negative.test(s) ? cancel() : { state, say: [turn.prompt], listen: true };
    const change = turn.change;
    const person = ctx.patients.find((p) => p.id === turn.patientId);
    if (!person) return cancel();
    if (change.kind === "close") {
      if (!ctx.visits.some((v) => v.id === change.visitId && v.patientId === person.id && openReferral(v))) return cancel();
      return { ...reply(referralDoneLine(person)), closed: { visitId: change.visitId } };
    }
    const out = reply({ text: each((p, l) => personName(l, person) + " · " + p.ui.saved) });
    if (change.kind === "amend") {
      const v = ctx.visits.find((v) => v.id === change.visitId && v.pendingFields.includes(change.field));
      if (!v) return cancel();
      out.say.unshift(...alertLines(evaluateAlerts({ ...v, ...change.value })));
    }
    return { ...out, change };
  }
  function confirm(person: Patient, change: Extract<WorkTurn, { kind: "confirm" }>["change"], detail: Line) {
    const prompt = { text: each((p, l) => p.readback([personName(l, person), detail.text[l]])) };
    return reply(prompt, { kind: "confirm", patientId: person.id, change, prompt });
  }
  if (turn?.kind === "fill") {
    const v = ctx.visits.find((v) => v.id === turn.visitId);
    const person = ctx.patients.find((p) => p.id === v?.patientId);
    if (!v || !person || heard.intent === "skip") return cancel();
    const field = turn.field;
    const raw =
      heard.extraction[field] ??
      (field === "ifa" && ["yes", "no"].includes(heard.intent)
        ? heard.intent === "yes"
        : field === "symptoms" && heard.intent === "no"
          ? []
          : undefined);
    const value = { [field]: raw };
    const spoken = fieldSpoken(field, value);
    if (
      !spoken ||
      !isPlausible(field, value, ctx.today) ||
      matchPatients(s, ctx.patients).some((h) => h.patient.id !== person.id)
    )
      return reply(question(field, true), turn);
    return confirm(
      person,
      { kind: "amend", visitId: v.id, field, value, at: ctx.now },
      { text: each((_, l) => shortDate(v.date, l) + " · " + spoken[l]) },
    );
  }

  function run(person: Patient, action: Action): Outcome {
    const mine = ctx.visits.filter((v) => v.patientId === person.id).sort((a, b) => b.createdAt - a.createdAt);
    if (action.kind === "birth" || action.kind === "newborn") {
      const record = person.newborn ?? (action.kind === "birth" ? action.record : undefined);
      // "Geeta ka HBNC kab hai?" before any delivery is recorded: say so, and how to record it.
      if (!record)
        return reply({
          text: each((_, l) =>
            personName(l, person) +
            " · " +
            (l === "hi"
              ? "अभी डिलीवरी दर्ज नहीं है। बोलिए: डिलीवरी कल अस्पताल में हुई।"
              : l === "mr"
                ? "अजून प्रसूतीची नोंद नाही."
                : "No delivery recorded yet. Say: she delivered yesterday in hospital."),
          ),
        });
      const schedule = newbornSchedule(record);
      const due = schedule.find((v) => !v.done);
      if (action.kind === "birth" && !person.newborn) {
        return confirm(
          person,
          { kind: "birth", patientId: person.id, record },
          {
            text: each((_, l) => {
              const home = record.setting === "home";
              const setting = l === "hi" ? (home ? "घर में जन्म" : "अस्पताल में जन्म") : home ? "Home birth" : "Facility birth";
              return [setting, longDate(record.birth, l), schedule.length + " HBNC", longDate(schedule[0].date, l)].join(" · ");
            }),
          },
        );
      }
      if (action.kind === "newborn" && action.complete && due && due.date <= ctx.today) {
        return confirm(
          person,
          { kind: "newborn", patientId: person.id, day: due.day, date: ctx.today, at: ctx.now },
          {
            text: each(
              (_, l) =>
                "HBNC " + due.day + " · " + shortDate(due.date, l) + (l === "hi" ? " की विजिट आज पूरी" : " completed today"),
            ),
          },
        );
      }
      return reply({
        text: each(
          (_, l) =>
            personName(l, person) + " · HBNC · " + schedule.map((v) => (v.done ? "✓ " : "") + shortDate(v.date, l)).join(", "),
        ),
      });
    }
    if (action.kind === "start") return { ...reply(question("month")), start: person };
    if (action.kind === "history") {
      const result = reply(historyLine(person, action.field, ctx));
      result.state.focus = person.id;
      return result;
    }
    if (action.kind === "miss") {
      const { reason, revisit } = action;
      if (person.newborn && revisit)
        return reply({
          text: each((_, l) =>
            l === "hi" ? "नवजात की तारीख बदलने के लिए एएनएम से बात करें।" : "Check newborn schedule changes with the ANM.",
          ),
        });
      if (revisit && !isPlausible("nextVisit", { nextVisit: revisit }, ctx.today)) return reply(SAY.unclear);
      return confirm(
        person,
        { kind: "attempt", attempt: { id: ctx.newId(), patientId: person.id, at: ctx.now, date: ctx.today, reason, revisit } },
        {
          text: each(
            (p, l) => words(l)[reason] + " · " + p.field.nextVisit + " " + (revisit ? longDate(revisit, l) : p.ui.pending),
          ),
        },
      );
    }
    if (action.kind === "fill") {
      const v = mine.find((v) => v.pendingFields.length && (!action.visitId || v.id === action.visitId));
      const field = v?.pendingFields.find((f) => f !== "name");
      if (!v || !field) return reply({ text: each((p) => p.ui.reportIncomplete + " 0") });
      return reply(
        { text: each((_, l) => personName(l, person) + " · " + shortDate(v.date, l) + ". " + question(field).text[l]) },
        { kind: "fill", field, visitId: v.id },
      );
    }
    const ref = mine.filter((v) => openReferral(v) && (!ctx.targetVisit || v.id === ctx.targetVisit)).at(-1);
    if (!ref) return reply(noReferralLine(person));
    const status = action.status;
    const detail = {
      text: each((p, l) => {
        const en = status
          ? { transport: "Transport unavailable", pending: "Has not arrived", planned: "Plans to go", unreachable: "No answer" }[
              status
            ]
          : "Arrival at facility confirmed";
        const hi = status
          ? { transport: "गाड़ी नहीं मिली", pending: "अभी नहीं पहुंचीं", planned: "जाने की योजना है", unreachable: "फ़ोन नहीं उठाया" }[
              status
            ]
          : "अस्पताल पहुंचने की पुष्टि";
        return (
          shortDate(ref.date, l) +
          " · " +
          (l === "hi" ? hi : l === "en" ? en : p.ui.reportReferred) +
          " · " +
          (status ? p.ui.pending : p.ui.reportClosed)
        );
      }),
    };
    return confirm(
      person,
      status ? { kind: "follow", visitId: ref.id, status, at: ctx.now } : { kind: "close", visitId: ref.id },
      detail,
    );
  }

  if (turn?.kind === "choose") {
    const candidates = ctx.patients.filter((p) => state.choices.includes(p.id));
    const person = pickChoice(s, candidates);
    if (turn.action.kind === "referral" && (negative.test(s) || future.test(s) || uncertain.test(s))) return cancel();
    return person ? run(person, turn.action) : { state, say: [whichLine(candidates)], listen: true };
  }
  const hits = matchPatients(s, ctx.patients).map((h) => h.patient);
  const isQuestion = heard.intent === "question" || heard.text.includes("?") || ask.test(q);
  const locality = s.match(/(?:टोला|tola)\s*(\d+|एक|दो|तीन|चार|ek|do|teen|char|one|two|three|four)/);
  // Match "why" as a word so "क्योंकि" (because) can explain a referral barrier.
  if (/(?:^| )(?:क्यों|kyu|kyun|kyon|why)(?: |$)/.test(s) && hits.length === 1) {
    const row = worklist(ctx).find((r) => r.patient.id === hits[0].id);
    return row ? reply({ text: each((_, l) => personName(l, row.patient) + " · " + reasons(row, l)) }) : reply(SAY.unclear);
  }
  // "Who is high risk?", "kitne referral baaki hain?": the open referrals.
  if (isQuestion && !hits.length && isRiskQuestion(q)) return reply(answerQuestion(q, ctx));
  if ((summary.test(s) || sendReport(s)) && !history.test(s)) return { ...reply(dailySummary(ctx)), handover: true };
  if (next.test(s) || (locality && !hits.length && (isQuestion || isBriefing(s)))) {
    const number = locality && tokenize(locality[1])[0]?.num;
    const rows = worklist(ctx).filter(
      (r) => !locality || r.patient.villageEn === "Tola " + number || r.patient.village === "टोला " + number,
    );
    const shown = next.test(s) ? rows.slice(0, 1) : rows;
    return reply({
      text: each(
        (p, l) => shown.map((r) => personName(l, r.patient) + " · " + reasons(r, l)).join(". ") || p.dueNone(p.dayWord.today),
      ),
    });
  }
  if (isBriefing(s) && !hits.length && !heard.extraction.bp && !heard.extraction.weight) {
    if (/tomorrow|कल|\bkal\b/.test(s)) return reply(answerQuestion(s, ctx));
    return reply(briefing(ctx));
  }
  let action: Action;
  if (/delivery|delivered|gave birth|डिलीवरी|डिलिवरी|प्रसव|जन्म हुआ/.test(s)) {
    const home = /घर|home/.test(s);
    const yesterday = /कल|yesterday|\bkal\b/.test(s);
    const today = /आज|today|\baaj\b/.test(s);
    const past = /हुई|हुआ|hui|hua|delivered|gave birth|was born|had a delivery/.test(s);
    if (
      isQuestion ||
      !past ||
      negative.test(s) ||
      uncertain.test(s) ||
      future.test(s) ||
      /nicu|sncu|discharge|low birth|कम वजन|छुट्टी|डिस्चार्ज|twins|जुडवा/.test(s) ||
      home === facility.test(s) ||
      today === yesterday
    ) {
      return reply({
        text: each((_, l) =>
          l === "hi"
            ? "सामान्य प्रसव की तारीख और जगह स्पष्ट बताएं। विशेष मामलों में एएनएम से तारीखें जांचें।"
            : "Specify a routine birth today or yesterday and the place. Check special schedules with the ANM.",
        ),
      });
    }
    action = {
      kind: "birth",
      record: {
        birth: yesterday ? addDays(ctx.today, -1) : ctx.today,
        setting: home ? "home" : "facility",
        recordedAt: ctx.now,
        completed: [],
      },
    };
  } else if (/hbnc|newborn|नवजात|एचबीएनसी/.test(s)) {
    action = {
      kind: "newborn",
      complete: !isQuestion && !negative.test(s) && !future.test(s) && !uncertain.test(s) && /complete|done|पूरी|puri/.test(s),
    };
  } else if (pending.test(s)) {
    const incomplete = ctx.visits.filter(
      (v) => v.pendingFields.length && (!hits.length || hits.some((p) => p.id === v.patientId)),
    );
    if (isQuestion || !incomplete.length)
      return reply({
        text: each(
          (p, l) => p.ui.reportIncomplete + " " + incomplete.length + ". " + incomplete.map((v) => personName(l, v)).join(", "),
        ),
      });
    action = { kind: "fill", visitId: ctx.targetVisit };
    if (!hits.length && /^(fill pending|अधूरी एंट्री पूरी करो|adhuri entry puri karo)$/.test(s)) {
      const person = ctx.patients.find((p) => p.id === incomplete[0].patientId);
      if (person) return run(person, action);
    }
  } else if (
    (history.test(q) && (isQuestion || (!heard.extraction.bp && !heard.extraction.weight))) ||
    (isQuestion && (fieldOf(q) || /referral|रेफरल/.test(s)))
  ) {
    action = { kind: "history", field: fieldOf(q) };
  } else if (/new visit|नई विजिट|नया विजिट|naya visit/.test(s)) {
    action = { kind: "start" };
  } else if (
    (facility.test(s) || translatedArrival(s) || /रेफरल|referral/.test(s)) &&
    // "পা ফুলে গেছে" (her feet have swollen) in a dictated visit is not "she went".
    !heard.extraction.bp && !heard.extraction.weight && !heard.extraction.month
  ) {
    if (isQuestion || uncertain.test(s) || heard.intent === "skip") return reply(SAY.unclear);
    const status = /गाडी|वाहन|एंबुलेंस|एम्बुलेंस|transport|gaadi|gadi|vehicle|ambulance/.test(s)
      ? "transport"
      : /फोन नहीं उठाया|no answer/.test(s)
        ? "unreachable"
        : negative.test(s) || heard.intent === "no"
          ? "pending"
          : future.test(s)
            ? "planned"
            : undefined;
    if (!status && !arrival.test(s) && !translatedArrival(s)) return reply(SAY.unclear);
    action = { kind: "referral", status };
  } else if (missed.test(s) && !isQuestion && !heard.extraction.bp && !heard.extraction.weight) {
    const reason = /फोन|phone|answer|उठाया/.test(s)
      ? "unreachable"
      : /मना|mana|declin|refus/.test(s)
        ? "declined"
        : /reschedule|^revisit/.test(s)
          ? "reschedule"
          : "absent";
    const revisit =
      /दोपहर|afternoon|शाम|evening/.test(s) && !/कल|kal|tomorrow/.test(s)
        ? ctx.today
        : /कल|\bkal\b|tomorrow/.test(s)
          ? addDays(ctx.today, 1)
          : parseDate(tokenize(s), ctx.today, { permissive: true })?.iso;
    action = { kind: "miss", reason, revisit };
  } else {
    if (
      (arrival.test(s) || (future.test(s) && hits.length > 0 && !heard.extraction.nextVisit)) &&
      !isQuestion &&
      !heard.extraction.bp &&
      !heard.extraction.month
    )
      return reply(SAY.unclear);
    if (isQuestion) {
      const toks = tokenize(s);
      const translated = toks.some((t) => t.sq === "kiske" || t.sq === "kaun");
      const day = toks.some((t) =>
        ["aaj", "kal", "today", "tomorrow", "parson", "parso", "आज", "कल", "परसो", "परसों"].includes(t.raw),
      );
      if (day && (translated || /घर|visit|काम|ghar|due|kaam|home|work|विजिट/.test(s))) return reply(answerQuestion(s, ctx));
      return reply(SAY.unclear);
    }
    return null;
  }
  if (hits.length > 1) {
    const out = reply(whichLine(hits), { kind: "choose", action });
    out.state = { ...out.state, phase: "choosing", choices: hits.map((p) => p.id) };
    return out;
  }
  const person =
    hits[0] ??
    ((action.kind === "history" || action.kind === "start") && !heard.extraction.name
      ? ctx.patients.find((p) => p.id === state.focus)
      : undefined);
  // "Nayi visit" with no woman named: the visit flow asks for her name.
  if (!person && action.kind === "start") return null;
  return person ? run(person, action) : reply(action.kind === "referral" ? WHOSE_REFERRAL : SAY.unclear);
}
