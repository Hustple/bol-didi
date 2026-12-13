import { presenting } from "./presentation";
import { blank, registerNames, snapshot, type Activity, type Snapshot } from "./schema";
import { FIELD_KEYS, REQUIRED_FIELDS, type FieldKey, type Heard } from "../types";
import { alertText, fieldLabel, fieldValue } from "../flow/speech";
import type { Outcome } from "../flow/machine";
import type { Db } from "../data/store";
import { dueList, monthlyReport } from "../data/registers";
import { LANG_INFO, type Lang } from "../i18n/langs";

const label = (k: FieldKey) => fieldLabel(k).en;
const post = (action: string, writer: string, state?: Snapshot) =>
  fetch("/api/observer", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + writer },
    body: JSON.stringify({ action, state }),
    signal: AbortSignal.timeout(5000),
    keepalive: action === "end",
  });
type Session = { writer: string; code: string; expires: number; data: Snapshot };
const key = "boldidi.observer.worker";
// Project only the matched display name and confirmed work intent. Never send the roster or IDs.
export function activityFor(out: Outcome, db: Db): Activity | null {
  const work = out.state.work ?? out.state.historyReturn?.work;
  const change =
    work?.kind === "confirm"
      ? work.change
      : out.closed
        ? { kind: "close" as const, visitId: out.closed.visitId }
        : out.change;
  if (!change) return null;
  const name = (id: string) => {
    const p = db.patients.find((p) => p.id === id);
    return (p?.nameEn || p?.name)?.slice(0, 180);
  };
  if (change.kind === "attempt") {
    const { patientId, reason, revisit } = change.attempt;
    const patient = name(patientId);
    return patient ? { kind: "attempt", patient, reason, revisit } : null;
  }
  if (change.kind !== "follow" && change.kind !== "close") return null;
  const visit = db.visits.find((v) => v.id === change.visitId);
  const patient = visit && name(visit.patientId);
  return visit && patient
    ? {
        kind: "referral",
        patient,
        date: visit.date,
        status: change.kind === "close" ? "arrived" : change.status,
      }
    : null;
}

export class WorkerFeed {
  private session?: Session;
  private busy = false;
  private timer?: number;
  private pulse?: number;
  private generation = 0;
  private lang = "English";
  private embedded = false;
  status = (text: string) => {
    void text;
  };
  private get storageKey() {
    return key + (this.embedded ? ".local" : ".remote");
  }
  attach(lang: Lang) {
    this.lang = LANG_INFO[lang].english;
    this.embedded = presenting();
    try {
      if (this.embedded && (parent.location.origin !== location.origin || parent.location.pathname !== "/demo")) return;
      const saved = JSON.parse(sessionStorage.getItem(this.storageKey) ?? "null");
      const restored = snapshot.safeParse(saved?.data);
      if (saved?.expires > Date.now() && restored.success) this.session = { ...saved, data: restored.data };
      if (this.embedded && !this.session)
        this.session = { writer: crypto.randomUUID(), code: "", expires: Date.now() + 3600000, data: blank(this.lang) };
      this.pulse = window.setInterval(() => {
        if (this.session && !this.embedded) this.update(() => {});
      }, 10000);
      if (this.session) {
        this.session.data.recording = false;
        this.session.data.lang = this.lang;
        this.status(this.embedded ? "Laptop demo" : this.session.code);
        this.update(() => {});
      }
    } catch {
      /* storage unavailable */
    }
  }
  detach() {
    clearInterval(this.pulse);
    this.generation++;
    clearTimeout(this.timer);
    if (this.embedded) parent.postMessage({ type: "bol-visit", state: null }, location.origin);
    this.session = undefined;
  }
  async pair() {
    if (this.session) {
      this.stop();
      return;
    }
    const id = ++this.generation;
    this.status("Connecting…");
    try {
      const data = blank(this.lang);
      const res = await post("create", "", data);
      if (!res.ok) throw Error();
      const { writer, code } = await res.json();
      if (id !== this.generation) return;
      this.session = { writer, code, expires: Date.now() + 3600000, data };
      this.status(code);
      this.update(() => {});
    } catch {
      if (id === this.generation) this.status("Unavailable · try /demo");
    }
  }
  stop() {
    if (this.session && !this.embedded) void post("end", this.session.writer).catch(() => {});
    try {
      sessionStorage.removeItem(this.storageKey);
    } catch {}
    this.generation++;
    this.session = undefined;
    this.status("");
  }
  private async flush() {
    const s = this.session;
    if (!s || this.busy || this.embedded) return;
    const seq = s.data.seq;
    this.busy = true;
    let retry = false;
    try {
      const res = await post("publish", s.writer, s.data);
      if (s !== this.session) return;
      if (res.status === 403) {
        this.stop();
        return;
      }
      if (!res.ok) throw Error();
      this.status(s.expires - Date.now() < 3420000 ? "Sharing · Stop" : s.code);
    } catch {
      retry = true;
      if (s === this.session) this.status("Reconnecting…");
    } finally {
      this.busy = false;
      if (this.session && (retry || this.session !== s || seq !== s.data.seq))
        this.timer = window.setTimeout(() => this.flush(), retry ? 1600 : 0);
    }
  }
  // Only a bounded display projection leaves the worker. Never wait for a viewer.
  private update(fn: (s: Snapshot) => void) {
    try {
      const session = this.session;
      if (!session) return;
      if (session.expires <= Date.now()) {
        this.stop();
        return;
      }
      const s = session.data;
      fn(s);
      s.seq++;
      s.chat = s.chat.slice(-24);
      s.events = s.events.slice(-60);
      if (this.embedded) parent.postMessage({ type: "bol-visit", state: s }, location.origin);
      else void this.flush();
      sessionStorage.setItem(this.storageKey, JSON.stringify(session));
    } catch {
      /* presentation must never affect a visit */
    }
  }
  private log(s: Snapshot, label: string, ms?: number, warn = false) {
    s.events.push({ label: label.slice(0, 180), ms, warn, at: Date.now() });
  }
  reset() {
    this.update((s) => Object.assign(s, blank(this.lang), { seq: s.seq }));
  }
  language(lang: Lang) {
    this.lang = LANG_INFO[lang].english;
    this.update((s) => {
      s.lang = this.lang;
      s.detected = undefined;
    });
  }
  saveFailed() {
    this.update((s) => {
      s.phase = "Save failed";
      this.log(s, "Save failed · draft retained", undefined, true);
    });
  }
  failure(text: string) {
    this.update((s) => this.log(s, text, undefined, true));
  }
  private begin(s: Snapshot) {
    if (s.end) Object.assign(s, blank(this.lang), { seq: s.seq });
    if (!s.start) s.start = Date.now();
  }
  recording(active: boolean) {
    this.update((s) => {
      if (active) this.begin(s);
      if (s.recording === active) return;
      s.recording = active;
      this.log(s, active ? "Recording started" : "Recording stopped");
    });
  }
  transcribed(ms?: number) {
    if (ms !== undefined) this.update((s) => this.log(s, "Speech service", ms));
  }
  input(text: string, voice: boolean, ms?: number, detected?: string, tapped = false, engine?: string) {
    this.update((s) => {
      this.begin(s);
      s.chat.push({ who: voice ? "ASHA · Voice" : tapped ? "ASHA · Tap" : "ASHA · Text", text: text.slice(0, 2400) });
      this.log(s, voice ? "Transcription received" : tapped ? "Answer tapped" : "Text received", ms);
      if (voice && engine === "local") this.log(s, "Offline transcription · on device");
      if (detected) {
        const codes: Record<string, string> = {
          hin: "Hindi",
          eng: "English",
          mar: "Marathi",
          tam: "Tamil",
          tel: "Telugu",
          ben: "Bengali",
          kan: "Kannada",
          mal: "Malayalam",
          guj: "Gujarati",
          pan: "Punjabi",
        };
        s.detected = Object.hasOwn(codes, detected) ? codes[detected] : detected.slice(0, 20);
        this.log(s, "Language detected · " + s.detected);
      }
      s.phase = "Processing";
    });
  }
  result(out: Outcome, heard: Heard, ms: number, checks: FieldKey[] | undefined, db: Db, provider?: number) {
    this.update((s) => {
      if (out.restarted) {
        const last = s.chat.slice(-1);
        Object.assign(s, blank(this.lang), { seq: s.seq, start: Date.now(), chat: last });
        this.log(s, "New patient · previous draft not saved");
      }
      if (provider !== undefined) this.log(s, "Model response", provider);
      const ex = FIELD_KEYS.filter((k) => heard.extraction[k] !== undefined);
      this.log(
        s,
        (heard.source === "rules" ? "Local rules" : "Model + rules") +
          (ex.length ? " · " + ex.map(label).join(", ") : ""),
        ms,
      );
      const v = out.saved ?? out.state.draft?.values ?? out.state.historyReturn?.draft?.values;
      s.phase =
        out.state.phase === "confirming"
          ? "Confirming"
          : out.saved
            ? "Saving"
            : out.state.phase === "idle"
              ? "Ready"
              : "In progress";
      const card = activityFor(out, db);
      if (card) {
        const saving = !!(out.change || out.closed);
        s.phase = saving ? "Saving" : "Confirming";
        if (!s.activity) this.log(s, "Patient identified · " + card.patient);
        if (saving || !s.activity)
          this.log(
            s,
            (card.kind === "attempt" ? "Visit attempt" : "Referral update") +
              (saving ? " confirmed" : " awaiting confirmation"),
          );
      }
      s.activity = card;
      if (!out.saved) {
        const warnings = out.say.filter((l) => l.tone === "alert" || l.tone === "advise");
        if (warnings.length) {
          s.alerts = warnings.map((l) => l.text.en.slice(0, 800));
          this.log(s, "Safety alerts · " + warnings.length, undefined, true);
        } else if (!v || checks) s.alerts = [];
      }
      if (!v) {
        s.fields = {};
        s.previous = {};
        s.sources = {};
        s.validation = "";
        return;
      }
      const speaker = s.chat.at(-1)?.who;
      const source =
        speaker === "ASHA · Voice"
          ? "Voice"
          : speaker === "ASHA · Tap"
            ? "Tap"
            : speaker === "ASHA · Text"
              ? "Text"
              : undefined;
      for (const k of FIELD_KEYS) {
        const val = fieldValue(k, v)?.en?.slice(0, 180),
          old = s.fields[k];
        if (val && old && old !== val && !out.saved) {
          s.previous[k] = old;
          this.log(s, label(k) + " corrected · " + old + " → " + val);
        }
        if (k === "name" && val && old !== val)
          this.log(s, (v.patientId ? "Patient identified · " : "Name captured · ") + val);
        if (val) {
          s.fields[k] = val;
          if (!out.saved && k === "name" && v.patientId) s.sources[k] = "Register";
          else if (!out.saved && old !== val) s.sources[k] = source;
        } else {
          delete s.fields[k];
          delete s.sources[k];
          delete s.previous[k];
        }
      }
      if (checks) {
        s.validation = checks.length ? "Check " + checks.map(label).join(", ") : "Entered values checked";
        this.log(s, s.validation, undefined, !!checks.length);
      }
      const missing = REQUIRED_FIELDS.filter((k) => !s.fields[k]);
      if (missing.length) this.log(s, "Missing · " + missing.map(label).join(", "));
      if (out.saved) this.log(s, "Visit confirmed");
    });
  }
  saved(out: Outcome, db: Db, today: string) {
    this.update((s) => {
      const c = out.change;
      const v = out.saved ?? (c?.kind === "amend" ? db.visits.find((x) => x.id === c.visitId) : undefined);
      const id =
        v?.patientId ?? (c?.kind === "attempt" ? c.attempt.patientId : c && "patientId" in c ? c.patientId : undefined);
      const row = dueList(db.patients, db.visits, today, db.attempts).find((r) => r.patient.id === id);
      const mark = (i: number, value: string) => {
        s.registers[i] = value;
        this.log(s, registerNames(s.activity)[i] + " · " + value);
      };
      if (s.activity?.kind === "referral") {
        mark(0, out.closed ? "Referral closed" : "Follow-up saved");
      } else if (s.activity?.kind === "attempt") {
        mark(0, "Attempt saved");
      }
      if (v) {
        s.alerts = v.alerts.map((a) => alertText(a).en.slice(0, 800));
        this.log(
          s,
          s.alerts.length ? "Safety alerts · " + s.alerts.length : "Safety checks complete",
          undefined,
          !!s.alerts.length,
        );
        if (c?.kind === "amend") {
          for (const k of FIELD_KEYS) {
            s.fields[k] = fieldValue(k, v)?.en;
            s.sources[k] = k === c.field ? "Updated" : "Register";
          }
          this.log(s, label(c.field) + " updated");
        }
        mark(0, "Visit saved");
        if (row?.lastVisit?.id === v.id) mark(1, row.due ?? "Date pending");
        if (v.date.slice(0, 7) === today.slice(0, 7)) mark(2, monthlyReport(db.visits, today).visits + " visits");
      } else if (row && (c?.kind !== "attempt" || row.attempt?.at === c.attempt.at)) mark(1, row.due ?? "Updated");
      if (
        row?.due &&
        (v
          ? row.lastVisit?.id === v.id &&
            row.due === v.nextVisit &&
            (!c || (c.kind === "amend" && c.field === "nextVisit"))
          : c?.kind !== "attempt" || (row.attempt?.at === c.attempt.at && !!c.attempt.revisit))
      )
        mark(3, row.due);
      s.phase = "Saved";
      s.end = Date.now();
    });
  }
  reply(out: Outcome, lang: Lang) {
    this.update((s) => {
      if (out.say.length)
        s.chat.push({
          who: "Bol Didi",
          text: out.say
            .map((l) => l.text[lang])
            .join(" ")
            .slice(0, 2400),
        });
      if (out.state.phase === "idle" && !out.state.draft && !out.state.work && !out.state.historyReturn)
        s.end = Date.now();
    });
  }
}
