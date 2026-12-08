"use client";

import { useState } from "react";
import { dueList, monthlyReport } from "@/lib/data/registers";
import type { Db } from "@/lib/data/store";
import { monthYear, PACKS, personName, shortDate, type Lang, type Pack } from "@/lib/i18n";
import { LIMITS, needsReferral } from "@/lib/rules/alerts";
import type { Visit } from "@/lib/types";

type Tab = "anc" | "due" | "month";

interface Props {
  db: Db;
  today: string;
  newest: string | null;
  lang: Lang;
}

function isHighBp(v: Visit): boolean {
  return !!v.bp && (v.bp.sys >= LIMITS.highBp.sys || v.bp.dia >= LIMITS.highBp.dia);
}

function AncRegister({ db, newest, lang }: Omit<Props, "today">) {
  const p = PACKS[lang];
  const visits = [...db.visits].sort((a, b) => b.createdAt - a.createdAt);
  const later = <span className="later">{p.ui.pending}</span>;
  return (
    <div className="table-scroll" tabIndex={0} aria-label={p.ui.tabAnc}>
      <table className="register">
        <thead>
          <tr>
            <th scope="col">{p.ui.colDate}</th>
            <th scope="col">{p.field.name}</th>
            <th scope="col">{p.field.month}</th>
            <th scope="col">{p.field.bp}</th>
            <th scope="col">{p.field.weight}</th>
            <th scope="col">{p.field.symptoms}</th>
            <th scope="col">{p.field.ifa}</th>
            <th scope="col">{p.field.nextVisit}</th>
          </tr>
        </thead>
        <tbody>
          {visits.map((v) => (
            <tr key={v.id} data-new={v.id === newest || undefined}>
              <td className="nowrap">{shortDate(v.date, lang)}</td>
              <th scope="row">
                <span className="reg-name">{personName(lang, v)}</span>
                {needsReferral(v.alerts) &&
                  (v.referralClosed ? (
                    <span className="tag tag-done">{p.ui.referDone}</span>
                  ) : (
                    <span className="tag tag-refer">{p.ui.refer}</span>
                  ))}
              </th>
              <td>{v.month !== undefined ? p.ordinal(v.month) : later}</td>
              <td className="num" data-high={isHighBp(v) || undefined}>
                {v.bp ? `${v.bp.sys}/${v.bp.dia}` : later}
              </td>
              <td className="num">{v.weight !== undefined ? p.kg(v.weight) : ""}</td>
              <td className="wrap">{v.symptoms ? (v.symptoms.length ? v.symptoms.map((s) => p.symptom[s]).join(", ") : p.noSymptoms) : ""}</td>
              <td>{v.ifa === undefined ? "" : v.ifa ? p.ui.yes : p.ui.no}</td>
              <td className="nowrap">{v.nextVisit ? shortDate(v.nextVisit, lang) : later}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function when(p: Pack, lang: Lang, inDays: number | undefined, due: string | undefined) {
  if (inDays === undefined || !due) return { text: p.ui.noDate, tone: "none" };
  if (inDays < 0) return { text: p.ui.overdue(-inDays), tone: "late" };
  if (inDays === 0) return { text: p.ui.dueToday, tone: "now" };
  if (inDays === 1) return { text: p.ui.dueTomorrow, tone: "soon" };
  return { text: shortDate(due, lang), tone: "none" };
}

function DueList({ db, today, lang }: Omit<Props, "newest">) {
  const p = PACKS[lang];
  return (
    <ul className="due">
      {dueList(db.patients, db.visits, today).map(({ patient, due, inDays }) => {
        const w = when(p, lang, inDays, due);
        const village = lang === "hi" || lang === "mr" ? patient.village : (patient.villageEn ?? patient.village);
        return (
          <li key={patient.id}>
            <span className="due-who">
              <span className="due-name">{personName(lang, patient)}</span>
              <span className="due-meta">
                {[village, patient.month ? p.monthOf(patient.month) : ""].filter(Boolean).join(", ")}
              </span>
            </span>
            <span className="due-when" data-tone={w.tone}>
              {w.text}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Monthly({ db, today, lang }: Omit<Props, "newest">) {
  const p = PACKS[lang];
  const r = monthlyReport(db.visits, today);
  const lines: { label: string; n: number; flag?: boolean }[] = [
    { label: p.ui.reportVisits, n: r.visits },
    { label: p.ui.reportWomen, n: r.women },
    { label: p.ui.reportHighBp, n: r.highBp, flag: true },
    { label: p.ui.reportReferred, n: r.referrals, flag: true },
    { label: p.ui.reportClosed, n: r.referralsClosed },
    { label: p.ui.reportSymptoms, n: r.withDangerSigns },
    { label: p.ui.reportNoIron, n: r.ifaNotTaken },
    { label: p.ui.reportIncomplete, n: r.incomplete },
  ];
  return (
    <div className="report">
      <p className="report-month">{monthYear(today, lang)}</p>
      <dl>
        {lines.map((l) => (
          <div key={l.label} data-flag={(l.flag && l.n > 0) || undefined}>
            <dt>{l.label}</dt>
            <dd>{l.n}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The same saved visits, laid out the three ways she has to report them. */
export function Registers({ db, today, newest, lang }: Props) {
  const [tab, setTab] = useState<Tab>("anc");
  const t = PACKS[lang].ui;
  const tabs: { id: Tab; label: string }[] = [
    { id: "anc", label: t.tabAnc },
    { id: "due", label: t.tabDue },
    { id: "month", label: t.tabMonth },
  ];
  return (
    <section className="books" aria-labelledby="books-title">
      <h2 id="books-title" className="section-title">
        {t.registersTitle}
      </h2>
      <div className="tabs" role="tablist" aria-label={t.registersTitle}>
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            id={`tab-${x.id}`}
            aria-selected={tab === x.id}
            aria-controls="register-panel"
            onClick={() => setTab(x.id)}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div className="tab-panel" role="tabpanel" id="register-panel" aria-labelledby={`tab-${tab}`}>
        {tab === "anc" && <AncRegister db={db} newest={newest} lang={lang} />}
        {tab === "due" && <DueList db={db} today={today} lang={lang} />}
        {tab === "month" && <Monthly db={db} today={today} lang={lang} />}
      </div>
    </section>
  );
}
