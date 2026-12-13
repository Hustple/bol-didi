"use client";

import { PACKS, type Lang } from "@/lib/i18n";
import { fieldValue } from "@/lib/flow/speech";
import { evaluateAlerts, HOSPITAL_NOW, isPlausible, LIMITS } from "@/lib/rules/alerts";
import { FIELD_KEYS, type AlertCode, type Extraction, type FieldKey, type Heard, type VisitValues } from "@/lib/types";
import type { SttMode } from "@/lib/voice/stt";

/** One conversation turn, as "How Didi decided" shows it. */
export interface DecidedTurn {
  heardBy: SttMode | "typed";
  sttMs?: number;
  understandMs: number;
  heard: Heard;
  /** The visit as it stands after this turn (or as saved). */
  values: VisitValues | null;
}

type Src = "agree" | "ai" | "rules" | "disagree" | null;

function has(ex: Extraction | undefined, f: FieldKey): boolean {
  if (!ex) return false;
  if (f === "symptoms") return !!ex.symptoms?.length || !!ex.notSymptoms?.length;
  return ex[f as keyof Extraction] !== undefined;
}

function same(f: FieldKey, a: Extraction, b: Extraction): boolean {
  if (f === "bp") return a.bp?.sys === b.bp?.sys && a.bp?.dia === b.bp?.dia;
  if (f === "month" || f === "weight" || f === "nextVisit" || f === "ifa") return a[f] === b[f];
  return true;
}

function sourceOf(f: FieldKey, rules: Extraction, llm?: Extraction): Src {
  if (!llm) return null;
  const r = has(rules, f);
  const l = has(llm, f);
  if (r && l) return same(f, rules, llm) ? "agree" : "disagree";
  return l ? "ai" : r ? "rules" : null;
}

/**
 * "How Didi decided": for the last thing she said, which engine heard it,
 * what the rules and the model each read, which values were refused as
 * impossible, and every danger rule with its threshold and whether it fired.
 * The danger rules are code; the panel shows that the model never decides them.
 */
export function Decided({ turn, lang, today }: { turn: DecidedTurn; lang: Lang; today: string }) {
  const p = PACKS[lang];
  const t = p.ui;
  const { heard } = turn;
  const rules = heard.trace?.rules ?? heard.extraction;
  const llm = heard.trace?.llm;
  const fields = FIELD_KEYS.filter((f) => has(heard.extraction, f) || has(rules, f) || has(llm, f));
  const heardBy = { typed: t.engTyped, hosted: t.engCloud, browser: t.engChrome, local: t.engPhone, none: t.engTyped }[turn.heardBy];
  const readBy = llm ? t.readBoth : heard.trace?.llmFailed ? t.readFailed : t.readRules;
  const fired = new Set<AlertCode>(turn.values ? evaluateAlerts(turn.values).map((a) => a.code) : []);
  const { highBp: hi, severeBp: sev } = LIMITS;
  const danger: { code: AlertCode; rule: string; level: string }[] = [
    { code: "bp_severe", rule: `${p.field.bp} ≥ ${sev.sys}/${sev.dia}`, level: t.lvlUrgent },
    {
      code: "bp_high_with_signs",
      rule: `${p.field.bp} ≥ ${hi.sys}/${hi.dia} + ${[p.symptom.swelling, p.symptom.headache, p.symptom.blurred_vision].join(" / ")}`,
      level: t.lvlUrgent,
    },
    { code: "bp_high", rule: `${p.field.bp} ≥ ${hi.sys}/${hi.dia}`, level: t.lvlRefer },
    { code: "bleeding", rule: p.symptom.bleeding, level: t.lvlUrgent },
    { code: "danger_sign", rule: HOSPITAL_NOW.map((s) => p.symptom[s]).join(" / "), level: t.lvlUrgent },
    { code: "fever", rule: p.symptom.fever, level: t.lvlRefer },
    { code: "ifa_missed", rule: `${p.field.ifa}: ✗`, level: t.lvlAdvise },
  ];

  return (
    <details className="decided">
      <summary>{t.decidedOpen}</summary>
      <dl className="decided-steps">
        <div>
          <dt>{t.decidedHeard}</dt>
          <dd>
            {heardBy}
            {turn.sttMs !== undefined && <span className="decided-ms">{turn.sttMs} ms</span>}
          </dd>
        </div>
        <div>
          <dt>{t.decidedRead}</dt>
          <dd>
            {readBy}
            <span className="decided-ms">{turn.understandMs} ms</span>
          </dd>
        </div>
      </dl>

      {fields.length ? (
        <ul className="decided-fields">
          {fields.map((f) => {
            const v = has(heard.extraction, f) ? heard.extraction : has(llm, f) ? llm! : rules;
            const shown = fieldValue(f, v)?.[lang] ?? "";
            const impossible = f !== "name" && f !== "symptoms" && f !== "ifa" && !isPlausible(f, v, today);
            const src = sourceOf(f, rules, llm);
            const badge = impossible ? t.rejectedValue : src === "agree" ? t.srcAgree : src === "ai" ? t.srcAi : src === "rules" ? t.srcRules : src === "disagree" ? t.srcDisagree : null;
            return (
              <li key={f} data-tone={impossible ? "bad" : src === "disagree" ? "warn" : undefined}>
                <span className="decided-field">{p.field[f]}</span>
                <span className="decided-value">{shown}</span>
                {badge && <span className="decided-badge">{badge}</span>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="decided-none">{t.noFields}</p>
      )}

      <p className="decided-sub">{t.decidedDanger}</p>
      <ul className="decided-rules">
        {danger.map((d) => (
          <li key={d.code} data-fired={fired.has(d.code) || undefined}>
            <span className="decided-dot" aria-hidden="true" />
            <span className="decided-rule">{d.rule}</span>
            <span className="decided-level">→ {d.level}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
