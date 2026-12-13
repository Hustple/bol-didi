import { describe, expect, it } from "vitest";
import { addVisit, closeReferral, seed } from "../data/store";
import { applyChange, dailySummary, worklist } from "../data/work";
import { dueList, monthlyReport } from "../data/registers";
import { understand } from "../extract/understand";
import { initialState, step } from "./machine";

const today = "2026-12-13";
function setup() {
  let db = seed(today);
  let state = initialState();
  let now = Date.parse(today + "T07:00:00Z");
  async function say(text: string) {
    const heard = await understand(text, {
      patients: db.patients,
      today,
      phase: state.phase,
      lang: "hi",
      useLlm: false,
      hint: state.work?.kind === "fill" ? state.work.field : (state.pending ?? undefined),
    });
    const out = step(state, heard, { ...db, today, now: ++now, newId: () => String(++now) });
    state = out.state;
    if (out.change) db = applyChange(db, out.change);
    if (out.saved) db = addVisit(db, out.saved, out.newPatient);
    if (out.closed) db = closeReferral(db, out.closed.visitId, today);
    return out;
  }
  return { say, db: () => db, day: () => ({ ...db, today }) };
}

describe("field work", () => {
  it.each([
    "Pooja PHC nahi gayi",
    "पूजा अस्पताल नहीं गई",
    "Pooja has not reached hospital",
    "Pooja kal hospital jayegi",
    "Pooja hospital shayad gayi",
    "Pooja reached hospital?",
    "Pooja nahi gayi",
    "Pooja hospital नहीं गई, गाड़ी नहीं मिली",
  ])("keeps arrival unconfirmed for %s", async (text) => {
    const h = setup();
    expect((await h.say(text)).closed).toBeUndefined();
    expect((await h.say("haan")).closed).toBeUndefined();
    expect(h.db().visits[1].referralClosed).toBeUndefined();
  });

  it("keeps an older referral visible and confirms only the original visit", async () => {
    const h = setup();
    h.db().visits.push({ ...h.db().visits[1], id: "later", createdAt: Date.parse(today), alerts: [] });
    expect(worklist(h.day())[0].patient.id).toBe("p3");
    expect((await h.say("Pooja hospital pahunchi")).closed).toBeUndefined();
    expect((await h.say("haan nahi gayi")).closed).toBeUndefined();
    await h.say("पूजा अस्पताल पहुंच गई है");
    expect((await h.say("हाँ")).closed?.visitId).toBe("s2");
    expect(h.db().visits.at(-1)?.referralClosed).toBeUndefined();
  });

  it("records a transport barrier separately", async () => {
    const h = setup();
    await h.say("पूजा अभी अस्पताल नहीं गई, गाड़ी नहीं मिली");
    await h.say("हाँ");
    expect(h.db().visits[1].followups?.[0].status).toBe("transport");
  });

  it("reschedules a missed household, then removes the retry after a visit", async () => {
    const h = setup();
    const before = monthlyReport(h.db().visits, today);
    await h.say("सुनीता देवी घर पर नहीं मिली, कल दोबारा जाना है");
    expect(h.db().attempts).toBeUndefined();
    await h.say("हाँ");
    expect(h.db().attempts?.[0].revisit).toBe("2026-12-14");
    expect(monthlyReport(h.db().visits, today)).toEqual(before);
    expect((await h.say("kal kiske ghar jaana hai")).say[0].text.en).toContain("Sunita Devi");
    expect(worklist(h.day()).some((r) => r.patient.id === "p1")).toBe(false);
    h.db().visits.push({
      ...h.db().visits[0],
      id: "new",
      patientId: "p1",
      createdAt: Date.parse(today) + 72000000,
      nextVisit: "2026-12-25",
    });
    expect(dueList(h.db().patients, h.db().visits, today, h.db().attempts).find((r) => r.patient.id === "p1")?.due).toBe(
      "2026-12-25",
    );
  });

  it("resolves the woman before history, then recalls the patient", async () => {
    const h = setup();
    expect((await h.say("सुनीता की पिछली रिपोर्ट बताओ")).state.phase).toBe("choosing");
    expect((await h.say("टोला दो")).say[0].text.en).toContain("Sunita Devi");
    expect((await h.say("पिछली बार वजन कितना था")).say[0].text.en).toContain("Weight");
    expect((await h.say("नया विजिट शुरू करो")).state.draft?.values.patientId).toBe("p1");
  });

  it("answers locality queries and never treats an unsupported question as tomorrow", async () => {
    const h = setup();
    expect((await h.say("टोला दो में किसके घर जाना है?")).say[0].text.en).toContain("Sunita Devi");
    expect((await h.say("What is the weather?")).say[0].text.en).not.toContain("Rekha");
    expect((await h.say("what was Pooja's last BP?")).say[0].text.en).toContain("142");
  });

  it("amends a missing value in place only after confirmation", async () => {
    const h = setup();
    const v = h.db().visits[1];
    delete v.weight;
    v.pendingFields = ["weight"];
    expect((await h.say("पूजा की अधूरी एंट्री पूरी करो")).state.work?.kind).toBe("fill");
    expect((await h.say("58 किलो")).state.work?.kind).toBe("confirm");
    expect(h.db().visits[1].weight).toBeUndefined();
    await h.say("yes");
    expect(h.db().visits).toHaveLength(3);
    expect(h.db().visits[1]).toMatchObject({ weight: 58, pendingFields: [], amendments: [{ field: "weight" }] });
    expect(monthlyReport(h.db().visits, today).incomplete).toBe(0);
  });

  it("previews aggregate numbers without names", async () => {
    const h = setup();
    expect((await h.say("आज का हिसाब बताओ")).handover).toBe(true);
    expect(dailySummary(h.day()).text.en).not.toContain("Pooja");
  });
});

it("confirms a routine facility birth and never duplicates the schedule", async () => {
  const h = setup();
  const birth = "गीता पासवान की कल अस्पताल में डिलीवरी हुई";
  expect((await h.say(birth)).state.work?.kind).toBe("confirm");
  expect(h.db().patients[4].newborn).toBeUndefined();
  await h.say("हाँ");
  expect(h.db().patients[4].newborn?.birth).toBe("2026-12-12");
  expect(dueList(h.db().patients, h.db().visits, today).find((r) => r.patient.id === "p5")?.due).toBe("2026-12-14");
  expect((await h.say(birth)).state.work).toBeUndefined();
  expect((await h.say("Geeta HBNC done")).state.work).toBeUndefined();
});

it("tracks a day-one home visit separately from ANC", async () => {
  const h = setup();
  await h.say("Geeta gave birth at home today");
  await h.say("yes");
  expect(worklist(h.day()).find((r) => r.patient.id === "p5")?.newbornDay).toBe(1);
  await h.say("Geeta HBNC done");
  await h.say("yes");
  expect(h.db().patients[4].newborn?.completed).toHaveLength(1);
  expect(h.db().visits).toHaveLength(3);
  expect(dailySummary(h.day()).text.en).toContain("HBNC 1");
});
