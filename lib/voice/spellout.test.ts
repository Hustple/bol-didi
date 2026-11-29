import { describe, expect, it } from "vitest";
import { LANGS } from "../i18n/langs";
import { speakable, spellNumber } from "./spellout";

describe("numbers are spoken in the speaking language", () => {
  it("spells the numbers a visit uses", () => {
    expect(spellNumber(150, "hi")).toBe("एक सौ पचास");
    expect(spellNumber(58, "hi")).toBe("अट्ठावन");
    expect(spellNumber(150, "ta")).toBe("நூற்று ஐம்பது");
    expect(spellNumber(200, "ta")).toBe("இருநூறு");
    expect(spellNumber(140, "mr")).toBe("एकशे चाळीस");
    expect(spellNumber(101, "te")).toBe("నూట ఒకటి");
    expect(spellNumber(95, "bn")).toBe("পঁচানব্বই");
  });

  it("rewrites a whole spoken line, keeping the words around the numbers", () => {
    expect(speakable("बी पी 150 बटा 95", "hi")).toBe("बी पी एक सौ पचास बटा पंचानबे");
    expect(speakable("பிபி 110 பை 70", "ta")).toBe("பிபி நூற்று பத்து பை எழுபது");
  });

  it("reads native digits and decimals", () => {
    expect(speakable("१ दिसंबर", "hi")).toBe("एक दिसंबर");
    expect(speakable("वजन 58.5 किलो", "hi")).toBe("वजन अट्ठावन दशमलव पाँच किलो");
  });

  it("leaves English alone", () => {
    expect(speakable("BP 150 over 95", "en")).toBe("BP 150 over 95");
  });

  it("covers every number from 0 to 999 in every Indian language, with no rule syntax left over", () => {
    for (const lang of LANGS.filter((l) => l !== "en")) {
      for (let n = 0; n < 1000; n++) {
        const words = spellNumber(n, lang);
        expect(words, `${lang} ${n}`).toBeTruthy();
        expect(words, `${lang} ${n}`).not.toMatch(/[<>%=[\]|0-9]/);
      }
    }
  });
});
