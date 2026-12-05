import { describe, expect, it } from "vitest";
import { detectIntent } from "../extract/intent";
import { extractRules } from "../extract/rules";
import { evaluateAlerts, isPlausible } from "../rules/alerts";
import { dueList, monthlyReport } from "../data/registers";
import { addVisit, seed } from "../data/store";
import { initialState, step, type FlowContext, type FlowState, type Outcome } from "./machine";
import type { Heard } from "../types";

const TODAY = "2026-11-27";

function harness() {
  let db = seed(TODAY);
  let state: FlowState = initialState();
  let n = 0;
  const ctx = (): FlowContext => ({ today: TODAY, patients: db.patients, visits: db.visits, now: 1_800_000_000_000 + n, newId: () => `id${++n}` });
  const say = (text: string): Outcome => {
    const hint = state.phase === "asking" ? state.pending ?? undefined : undefined;
    const heard: Heard = {
      text,
      intent: detectIntent(text),
      extraction: extractRules(text, { today: TODAY, patients: db.patients, hint, nameKnown: !!state.draft?.values.name && state.phase !== "saved" }),
      source: "rules",
    };
    const out = step(state, heard, ctx());
    state = out.state;
    if (out.saved) db = addVisit(db, out.saved, out.newPatient);
    return out;
  };
  return { say, state: () => state, db: () => db };
}

const spoken = (out: Outcome) => out.say.map((l) => l.text.hi).join(" ");

describe("the visit conversation", () => {
  it("runs the flow from the brief end to end", () => {
    const h = harness();

    // 1-3. She speaks, the app reads it back.
    let out = h.say("Sunita Devi, saatva mahina, BP 150 by 95, pairon mein sujan, iron ki goli nahi le rahi");
    expect(h.state().phase).toBe("confirming");
    expect(spoken(out)).toBe("सुनीता देवी, सातवां महीना, बी पी 150 बटा 95, सूजन, आयरन की गोली नहीं ले रही हैं। सही है?");
    expect(out.listen).toBe(true);

    // 4. She corrects one field; only that field is read back.
    out = h.say("Nahi, BP 140 by 90");
    expect(h.state().phase).toBe("confirming");
    expect(spoken(out)).toBe("बी पी 140 बटा 90। सही है?");
    expect(h.state().draft!.values.month).toBe(7);

    // 5. Confirmed, so each field she left out is asked for in turn.
    out = h.say("haan");
    expect(h.state().phase).toBe("asking");
    expect(h.state().pending).toBe("weight");
    expect(spoken(out)).toBe("वजन कितना है?");

    // A quick answer is echoed and the next question follows in the same breath.
    out = h.say("58 kilo");
    expect(h.state().pending).toBe("nextVisit");
    expect(spoken(out)).toBe("ठीक है, वजन 58 किलो। अगली जांच की तारीख?");

    out = h.say("agle mangalvar");
    expect(spoken(out)).toBe("अगली जांच 1 दिसंबर, मंगलवार। सही है?");

    // 6-7. Alert by fixed rule, then saved.
    out = h.say("haan sahi hai");
    expect(h.state().phase).toBe("saved");
    expect(out.listen).toBe(false);
    expect(out.say[0].text.hi).toBe("ध्यान दें दीदी। बी पी ज़्यादा है और सूजन है। आज ही पी एच सी रेफर करें।");
    expect(out.say.at(-1)!.text.hi).toBe("सुनीता देवी की विजिट दर्ज हो गई।");

    const visit = out.saved!;
    expect(visit.patientId).toBe("p1");
    expect(visit.bp).toEqual({ sys: 140, dia: 90 });
    expect(visit.weight).toBe(58);
    expect(visit.nextVisit).toBe("2026-12-01");
    expect(visit.alerts.map((a) => a.code)).toEqual(["bp_high_with_signs", "ifa_missed"]);
    expect(visit.pendingFields).toEqual([]);

    // The same visit now shows in the due list and the monthly counts.
    const due = dueList(h.db().patients, h.db().visits, TODAY).find((r) => r.patient.id === "p1")!;
    expect(due.due).toBe("2026-12-01");
    const report = monthlyReport(h.db().visits, TODAY);
    expect(report.visits).toBe(4);
    expect(report.highBp).toBe(2);
  });

  it("reads back the corrected BP when she corrects herself mid-sentence", () => {
    const h = harness();
    const out = h.say("Sunita Devi, saatva mahina, BP 150 by 95, nahi nahi, 140 by 90");
    expect(h.state().phase).toBe("confirming");
    expect(h.state().draft!.values.bp).toEqual({ sys: 140, dia: 90 });
    expect(h.state().draft!.status.bp).toBe("unsure");
    expect(spoken(out)).toContain("140 बटा 90");
    expect(spoken(out)).not.toContain("150");
  });

  it("asks 'what should I change?' after a bare no", () => {
    const h = harness();
    h.say("Rekha Kumari paanchva mahina BP 110 by 70");
    const out = h.say("nahi");
    expect(spoken(out)).toBe("क्या बदलना है?");
    expect(h.state().phase).toBe("confirming");
    h.say("chhatha mahina");
    expect(h.state().draft!.values.month).toBe(6);
  });

  it("never saves an impossible value: it asks again", () => {
    const h = harness();
    let out = h.say("Rekha Kumari paanchva mahina BP 15 by 95");
    expect(h.state().draft!.values.bp).toBeUndefined();
    expect(spoken(out)).not.toContain("15");
    out = h.say("haan");
    expect(h.state().pending).toBe("bp");
    expect(spoken(out)).toBe("बी पी कितना है?");
    out = h.say("300 by 90");
    expect(spoken(out)).toBe("बी पी 300 बटा 90 सुना। यह सही नहीं लगता। बी पी कितना है?");
    out = h.say("ek sau bees bata assi");
    expect(spoken(out)).toBe("बी पी 120 बटा 80। सही है?");
  });

  it("asks for every field she left out, and takes plain yes and no as answers", () => {
    const h = harness();
    h.say("Anita Singh teesra mahina BP 110 by 70");
    let out = h.say("haan");
    expect(spoken(out)).toBe("वजन कितना है?");
    out = h.say("pata nahi");
    expect(spoken(out)).toBe("ठीक है, बाद में भरेंगे। कोई तकलीफ़ है?");
    out = h.say("nahi");
    expect(spoken(out)).toBe("ठीक है, कोई तकलीफ़ नहीं। आयरन की गोली ले रही हैं?");
    out = h.say("haan");
    expect(spoken(out)).toBe("ठीक है, आयरन की गोली ले रही हैं। अगली जांच की तारीख?");
    out = h.say("pata nahi");
    expect(out.saved!.pendingFields).toEqual(["weight", "nextVisit"]);
    expect(out.saved!.symptoms).toEqual([]);
    expect(out.saved!.ifa).toBe(true);
    expect(out.say[0].text.hi).toBe("ठीक है, बाद में भरेंगे।");
  });

  it("asks which symptom after a bare yes", () => {
    const h = harness();
    h.say("Anita Singh teesra mahina BP 110 by 70 vajan 49 kilo");
    h.say("haan");
    expect(h.state().pending).toBe("symptoms");
    let out = h.say("haan");
    expect(spoken(out)).toBe("क्या तकलीफ़ है?");
    out = h.say("ulti ho rahi hai");
    expect(spoken(out)).toBe("ठीक है, उल्टी। आयरन की गोली ले रही हैं?");
  });

  it("says why a date was not accepted", () => {
    const h = harness();
    h.say("Rekha Kumari paanchva mahina BP 110 by 70 vajan 52 kilo koi takleef nahi hai iron ki goli le rahi hai");
    let out = h.say("haan");
    expect(h.state().pending).toBe("nextVisit");
    out = h.say("6th November");
    expect(spoken(out)).toBe("यह तारीख तो निकल चुकी है। अगली जांच की तारीख?");
    out = h.say("6th December");
    expect(spoken(out)).toBe("अगली जांच 6 दिसंबर, रविवार। सही है?");
    out = h.say("haan");
    expect(out.saved!.nextVisit).toBe("2026-12-06");
  });

  it("switches to guided questions after two unclear attempts", () => {
    const h = harness();
    let out = h.say("hmm");
    expect(spoken(out)).toContain("आवाज़ साफ़ नहीं आई");
    out = h.say("");
    expect(h.state().phase).toBe("asking");
    expect(h.state().pending).toBe("name");
    out = h.say("Geeta Paswan");
    expect(spoken(out)).toBe("गीता पासवान। सही है?");
  });

  it("repeats the confirm question once for background noise, then waits", () => {
    const h = harness();
    h.say("Rekha Kumari paanchva mahina BP 110 by 70");
    let out = h.say("arre bachche chup raho");
    expect(spoken(out)).toBe("सही है? हां या नहीं बोलिए।");
    out = h.say("chup");
    expect(out.say).toEqual([]);
    expect(out.listen).toBe(false);
    expect(h.state().phase).toBe("confirming");
  });

  it("discards a visit only after a spoken confirmation", () => {
    const h = harness();
    h.say("Rekha Kumari paanchva mahina BP 110 by 70");
    let out = h.say("radd karo");
    expect(h.state().phase).toBe("cancelling");
    out = h.say("nahi");
    expect(h.state().phase).toBe("confirming");
    expect(spoken(out)).toContain("विजिट जारी है");
    h.say("radd karo");
    out = h.say("haan");
    expect(h.state().phase).toBe("idle");
    expect(h.db().visits).toHaveLength(3);
  });

  it("answers a question from the saved visits", () => {
    const h = harness();
    const out = h.say("kal kiske ghar jaana hai?");
    expect(spoken(out)).toBe("कल 2 घर जाना है। रेखा कुमारी, पूजा यादव।");
    expect(h.state().phase).toBe("idle");
  });

  it("adds a woman who was not in the register", () => {
    const h = harness();
    h.say("Kavita Kumari chhatha mahina BP 120 by 80, agle hafte dobara jaanch");
    h.say("haan");
    h.say("60 kilo");
    h.say("koi takleef nahi");
    const out = h.say("haan le rahi hai");
    expect(out.newPatient!.name).toBe("Kavita Kumari");
    expect(h.db().patients).toHaveLength(6);
  });
});

describe("fixed rules", () => {
  it("rejects values outside the possible range", () => {
    expect(isPlausible("bp", { bp: { sys: 300, dia: 90 } }, TODAY)).toBe(false);
    expect(isPlausible("bp", { bp: { sys: 90, dia: 110 } }, TODAY)).toBe(false);
    expect(isPlausible("bp", { bp: { sys: 150, dia: 95 } }, TODAY)).toBe(true);
    expect(isPlausible("month", { month: 12 }, TODAY)).toBe(false);
    expect(isPlausible("nextVisit", { nextVisit: "2026-11-20" }, TODAY)).toBe(false);
  });

  it("raises alerts from thresholds alone", () => {
    expect(evaluateAlerts({ bp: { sys: 120, dia: 80 } })).toEqual([]);
    expect(evaluateAlerts({ bp: { sys: 140, dia: 85 } }).map((a) => a.code)).toEqual(["bp_high"]);
    expect(evaluateAlerts({ bp: { sys: 150, dia: 95 }, symptoms: ["headache"] })[0].level).toBe("urgent");
    expect(evaluateAlerts({ bp: { sys: 165, dia: 100 } })[0].code).toBe("bp_severe");
    expect(evaluateAlerts({ symptoms: ["bleeding"] })[0].level).toBe("urgent");
  });
});
