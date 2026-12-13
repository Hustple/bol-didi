import { describe, expect, it } from "vitest";
import { extractRules } from "./rules";
import { seed } from "../data/store";

// What Whisper small (offline, on the phone) actually writes for spoken Hindi:
// its own spellings, not the dictionary's. The rules must read them the same.
const TODAY = "2026-11-27";
const patients = seed(TODAY).patients;
const read = (text: string) => extractRules(text, { today: TODAY, patients });

describe("Whisper's Hindi spellings", () => {
  it("reads a whole visit with a mid-sentence correction", () => {
    const r = read("सूनिता देवी, सात्वा महीना, बीपी एक सो पचास बाय पचानवे, नहीं नहीं, एक सो चालिस बाय नभे, पैरो में सुजन आई.");
    expect(r.patientId).toBe("p1");
    expect(r.month).toBe(7);
    expect(r.bp).toEqual({ sys: 140, dia: 90 });
    expect(r.symptoms).toEqual(["swelling"]);
  });

  it.each([
    ["एक सो पचास बाय पचानवे", { sys: 150, dia: 95 }],
    ["बीपी एक सो चालिस बाय नभे", { sys: 140, dia: 90 }],
  ])("BP from %s", (text, bp) => {
    expect(read(text).bp).toEqual(bp);
  });
});

it("keeps a standalone blood pressure reading separate from the patient name", () => {
  const reading = read("Blood pressure is 140 over 90.");
  expect(reading.bp).toEqual({ sys: 140, dia: 90 });
  expect(reading.name).toBeUndefined();
  expect(read("Meena blood pressure is 140 over 90.").name).toBe("Meena");
});
