import { useState } from "react";
import { dailySummary, reasons, words, worklist, type Day } from "@/lib/data/work";
import { PACKS, personName, shortDate, type Lang } from "@/lib/i18n";
import { placeName } from "@/lib/flow/speech";

interface Props {
  day: Day;
  lang: Lang;
  submit: (text: string, visitId?: string, label?: string) => void;
  preview: boolean;
  onClose: () => void;
}

export function Worklist({ day, lang, submit, preview, onClose }: Props) {
  const [shared, setShared] = useState<"ready" | "opened" | "confirmed">("ready");
  const [copy, setCopy] = useState(false);
  const rows = worklist(day);
  const w = words(lang);
  const t = PACKS[lang].ui;
  const summary = dailySummary(day).text[lang];
  const share = async () => {
    try {
      if (!navigator.share) {
        setCopy(true);
        return;
      }
      await navigator.share({ text: summary });
      setShared("opened");
    } catch {
      setCopy(true);
    }
  };
  return (
    <section className="work-panel" aria-label={w.work}>
      <div className="work-actions">
        <h2>
          {w.work} · {rows.length}
        </h2>
        <button
          onClick={() => {
            setShared("ready");
            setCopy(false);
            submit("daily summary", undefined, w.summary);
          }}
        >
          {w.summary}
        </button>
      </div>
      {preview && (
        <div className="day-report">
          <p>{summary}</p>
          <div className="work-actions">
            <button onClick={share}>{t.shareAnm}</button>
            {(copy || shared === "opened") && <button onClick={() => setShared("confirmed")}>{w.shared}</button>}
            {shared === "confirmed" && <strong>✓ {w.shared}</strong>}
            <button onClick={onClose}>{t.close}</button>
          </div>
          {copy && <textarea aria-label={w.summary} readOnly value={summary} onFocus={(e) => e.target.select()} />}
        </div>
      )}
      {rows.map((row) => {
        const person = row.patient;
        const name = person.nameEn;
        const act = (command: string, label: string, visit?: string) =>
          submit(name + " " + command, visit, personName(lang, person) + " · " + label);
        return (
          <details key={person.id} data-priority={row.rank < 3}>
            <summary>
              <strong>{personName(lang, person)}</strong> · {placeName(lang, person)}
              <span>{reasons(row, lang)}</span>
            </summary>
            <div className="work-actions">
              <button onClick={() => act("history", w.history)}>{w.history}</button>
              {row.newbornDay ? (
                <button onClick={() => act("HBNC done", "HBNC ✓")}>HBNC {row.newbornDay} ✓</button>
              ) : (
                <button onClick={() => act("new visit", w.start)}>{w.start}</button>
              )}
              {!person.newborn && (
                <button onClick={() => act("not home tomorrow", w.absent)}>
                  {w.absent} · {PACKS[lang].dayWord.tomorrow}
                </button>
              )}
              {row.referrals.map((v) => (
                <button key={v.id} onClick={() => act("reached hospital", t.reportClosed, v.id)}>
                  {t.reportClosed} · {shortDate(v.date, lang)}
                </button>
              ))}
              {row.pending.map((v) => (
                <button key={v.id} onClick={() => act("fill pending", t.reportIncomplete, v.id)}>
                  {t.reportIncomplete} · {shortDate(v.date, lang)}
                </button>
              ))}
            </div>
          </details>
        );
      })}
    </section>
  );
}
