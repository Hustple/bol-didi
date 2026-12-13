"use client";

import { createPortal } from "react-dom";
import { cells, headers, sheetRows } from "@/lib/data/export";
import { dueList, monthlyReport } from "@/lib/data/registers";
import type { Db } from "@/lib/data/store";
import { monthYear, PACKS, personName, shortDate, type Lang } from "@/lib/i18n";

export type ReportKind = "anc" | "due" | "month";

interface Props {
  kind: ReportKind;
  db: Db;
  today: string;
  lang: Lang;
  ashaName?: string;
  place?: string;
}

/*
  The page that goes to the printer or into a PDF. It is rendered straight
  into <body>, outside the app and any open dialog, because print CSS hides
  everything else: a report inside the app (or inside a modal dialog) would
  be hidden with it and the preview would come out blank.
*/
function Report({ kind, db, today, lang, ashaName, place }: Props) {
  const p = PACKS[lang];
  const t = p.ui;
  const title = kind === "anc" ? t.exportTitle : kind === "due" ? t.tabDue : t.tabMonth;

  let body: React.ReactNode;
  if (kind === "anc") {
    const rows = sheetRows(db, today.slice(0, 7));
    body = (
      <table className="paper-table">
        <thead>
          <tr>
            <th scope="col">#</th>
            {headers(lang).map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.visit.id}>
              <td>{i + 1}</td>
              {cells(r, lang).map((c, k) => (
                <td key={k}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  } else if (kind === "due") {
    const rows = dueList(db.patients, db.visits, today, db.attempts);
    body = (
      <table className="paper-table">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">{p.field.name}</th>
            <th scope="col">{t.colVillage}</th>
            <th scope="col">{p.field.month}</th>
            <th scope="col">{p.field.nextVisit}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ patient, due, inDays, newbornDay }, i) => (
            <tr key={patient.id}>
              <td>{i + 1}</td>
              <td>{personName(lang, patient)}</td>
              <td>{lang === "hi" || lang === "mr" ? patient.village : (patient.villageEn ?? patient.village)}</td>
              <td>{patient.newborn ? (newbornDay ? "HBNC " + newbornDay : "HBNC ✓") : patient.month ? p.monthOf(patient.month) : "–"}</td>
              <td>
                {inDays === undefined || !due
                  ? t.noDate
                  : inDays < 0
                    ? `${shortDate(due, lang)} · ${t.overdue(-inDays)}`
                    : inDays === 0
                      ? t.dueToday
                      : shortDate(due, lang)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  } else {
    const r = monthlyReport(db.visits, today);
    const lines: [string, number][] = [
      [t.reportVisits, r.visits],
      [t.reportWomen, r.women],
      [t.reportHighBp, r.highBp],
      [t.reportReferred, r.referrals],
      [t.reportClosed, r.referralsClosed],
      [t.reportSymptoms, r.withDangerSigns],
      [t.reportNoIron, r.ifaNotTaken],
      [t.reportIncomplete, r.incomplete],
    ];
    body = (
      <table className="paper-table print-counts">
        <tbody>
          {lines.map(([label, n]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{n}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <article className="paper" lang={lang}>
      <header className="paper-head">
        <h2>{title}</h2>
        <p>{kind === "due" ? shortDate(today, lang) : monthYear(today, lang)}</p>
      </header>
      <dl className="paper-meta">
        <div>
          <dt>{t.sheetAsha}</dt>
          <dd>{ashaName}</dd>
        </div>
        <div>
          <dt>{t.sheetPlace}</dt>
          <dd>{place}</dd>
        </div>
      </dl>
      {body}
      <p className="paper-sign">
        {t.sheetSign}: <span />
      </p>
    </article>
  );
}

export function PrintReport({ kind, ...rest }: Omit<Props, "kind"> & { kind: ReportKind | null }) {
  if (!kind || typeof document === "undefined") return null;
  return createPortal(
    <div className="print-root">
      <Report kind={kind} {...rest} />
    </div>,
    document.body,
  );
}
