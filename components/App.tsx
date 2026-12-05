"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertIcon, ChevronIcon, GlobeIcon, MarkIcon, MicIcon, PlayIcon, SendIcon, SpeakerIcon, StopIcon } from "./icons";
import { LanguageSheet, type SheetMode } from "./LanguageSheet";
import { Registers } from "./Registers";
import { VisitCard } from "./VisitCard";
import { addVisit, loadDb, resetDb, saveDb, type Db } from "@/lib/data/store";
import { todayIso } from "@/lib/extract/dates";
import { understand } from "@/lib/extract/understand";
import { initialState, step, type FlowState } from "@/lib/flow/machine";
import { alertText, fieldSpoken } from "@/lib/flow/speech";
import { isLang, LANG_INFO, PACKS, type Lang, type Pack } from "@/lib/i18n";
import type { FieldKey, Heard, Line, Visit } from "@/lib/types";
import { browserSttSupported, hostedSttSupported, listen, SttError, type ListenSession, type SttMode, type SttProblem } from "@/lib/voice/stt";
import { playCue, unlockCues } from "@/lib/voice/cues";
import { browserVoices, createSpeaker, type Speaker } from "@/lib/voice/tts";

type Ui = "idle" | "listening" | "thinking" | "speaking";

interface Caps {
  stt: boolean;
  tts: boolean;
  llm: boolean;
}

interface Boot {
  today: string;
  caps: Caps;
  browserStt: boolean;
  voices: Set<Lang>;
}

interface Sample {
  /** What would be said, in the speaking language. */
  text: string;
  /** What tapping it does, in the screen's language. */
  label: string;
}

/** How long each step of the last turn took, in ms. */
interface TurnTiming {
  /** Upload and transcription. Hosted listening only. */
  stt?: number;
  /** Rule parser, plus Claude when it was asked. */
  understand: number;
  /** From the reply being ready to its first sound, including fetching hosted audio. */
  speak?: number;
  source: Heard["source"];
}

const NO_CAPS: Caps = { stt: false, tts: false, llm: false };
/** A press shorter than this is a tap: the mic stays open until she stops talking. */
const TAP_MS = 450;
const LANG_KEY = "boldidi.lang";

function problemText(t: Pack["ui"], problem: SttProblem, voiceLang: Lang): string {
  switch (problem) {
    case "blocked":
      return t.problemBlocked;
    case "no-mic":
      return t.problemNoMic;
    case "network":
      return t.problemNetwork;
    case "provider":
      return t.problemProvider;
    case "language":
      return t.problemLanguage(LANG_INFO[voiceLang].native);
    default:
      return t.problemUnsupported;
  }
}

function samplesFor(flow: FlowState, voice: Pack, ui: Pack["ui"]): Sample[] {
  const s = voice.samples;
  if (flow.phase === "cancelling") {
    return [
      { text: s.yes, label: ui.tryDiscard },
      { text: s.no, label: ui.tryKeep },
    ];
  }
  if (flow.phase === "confirming") {
    return [
      { text: s.yes, label: ui.tryYes },
      { text: s.fixBp, label: ui.tryFixBp },
      { text: s.cancel, label: ui.tryCancel },
    ];
  }
  if (flow.phase === "asking" && flow.pending) {
    return [
      { text: s.answer[flow.pending], label: ui.tryAnswer },
      { text: s.dontKnow, label: ui.tryDontKnow },
    ];
  }
  return [
    { text: s.visit, label: ui.tryVisit },
    { text: s.complete, label: ui.tryComplete },
    { text: s.question, label: ui.tryQuestion },
  ];
}

function statusText(ui: Ui, flow: FlowState, t: Pack["ui"]): string {
  if (ui === "listening") return t.listening;
  if (ui === "thinking") return t.thinking;
  if (ui === "speaking") return t.speaking;
  if (flow.phase === "confirming" || flow.phase === "cancelling") return t.sayYesNo;
  if (flow.phase === "asking") return t.sayAnswer;
  return t.sayVisit;
}

let idCounter = 0;
const newId = () => `v${Date.now().toString(36)}${(idCounter++).toString(36)}`;

export default function App() {
  const [boot, setBoot] = useState<Boot | null>(null);
  const [db, setDb] = useState<Db | null>(null);
  const [flow, setFlow] = useState<FlowState>(initialState);
  const [ui, setUi] = useState<Ui>("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const [heard, setHeard] = useState("");
  const [interim, setInterim] = useState("");
  const [problem, setProblem] = useState<SttProblem | null>(null);
  const [typed, setTyped] = useState("");
  const [lastSaved, setLastSaved] = useState<Visit | null>(null);
  const [hostedSttDown, setHostedSttDown] = useState(false);
  const [uiLang, setUiLang] = useState<Lang>("en");
  const [voiceLang, setVoiceLang] = useState<Lang>("en");
  const [sheet, setSheet] = useState<SheetMode | null>(null);
  const [timing, setTiming] = useState<TurnTiming | null>(null);

  const flowRef = useRef(flow);
  const dbRef = useRef<Db | null>(null);
  const bootRef = useRef<Boot | null>(null);
  const voiceRef = useRef<Lang>("en");
  const hostedDownRef = useRef(false);
  const run = useRef(0);
  const session = useRef<ListenSession | null>(null);
  const tapSession = useRef(false);
  const pressedAt = useRef(0);
  const micRef = useRef<HTMLButtonElement>(null);
  const speaker = useRef<Speaker | null>(null);
  const typeRef = useRef<HTMLInputElement>(null);
  /** Transcription time of the utterance being handled, set by the hosted recogniser. */
  const sttMs = useRef<number | undefined>(undefined);
  const onTranscribed = useCallback((ms: number) => {
    sttMs.current = ms;
  }, []);

  const p = PACKS[uiLang];
  const t = p.ui;
  const voicePack = PACKS[voiceLang];

  useEffect(() => {
    let alive = true;
    (async () => {
      const today = todayIso();
      const [caps, voices] = await Promise.all([
        fetch("/api/health")
          .then((r) => (r.ok ? (r.json() as Promise<Caps>) : NO_CAPS))
          .catch(() => NO_CAPS),
        browserVoices(),
      ]);
      if (!alive) return;
      // Her language choice, from the last visit to this page.
      try {
        const saved = JSON.parse(window.localStorage.getItem(LANG_KEY) ?? "{}") as { ui?: unknown; voice?: unknown };
        if (isLang(saved.ui)) setUiLang(saved.ui);
        if (isLang(saved.voice)) {
          setVoiceLang(saved.voice);
          voiceRef.current = saved.voice;
        }
      } catch {
        // No saved choice: English on screen, English voice.
      }
      const loaded = loadDb(today);
      const b: Boot = { today, caps, browserStt: browserSttSupported(), voices };
      bootRef.current = b;
      dbRef.current = loaded;
      speaker.current = createSpeaker(() => !!bootRef.current?.caps.tts);
      setBoot(b);
      setDb(loaded);
    })();
    return () => {
      alive = false;
      speaker.current?.cancel();
      session.current?.cancel();
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = uiLang;
  }, [uiLang]);

  const sttMode = useCallback((): SttMode => {
    const b = bootRef.current;
    if (!b) return "none";
    if (b.caps.stt && !hostedDownRef.current && hostedSttSupported()) return "hosted";
    return b.browserStt ? "browser" : "none";
  }, []);

  const setMicLevel = useCallback((level: number) => {
    micRef.current?.style.setProperty("--level", level.toFixed(2));
  }, []);

  const report = useCallback((err: unknown) => {
    const code = err instanceof SttError ? err.problem : "unsupported";
    if (code === "provider") {
      hostedDownRef.current = true;
      setHostedSttDown(true);
    }
    if (code === "unsupported" || code === "language") typeRef.current?.focus({ preventScroll: true });
    setProblem(code);
    setUi("idle");
  }, []);

  /** One turn of the conversation, and every hands-free reply that follows it. */
  const handle = useCallback(
    async (first: string, mine: number) => {
      const b = bootRef.current;
      if (!b) return;
      let text = first;

      for (;;) {
        const current = dbRef.current;
        if (!current) return;
        const state = flowRef.current;
        const lang = voiceRef.current;
        setHeard(text);
        setInterim("");
        setUi("thinking");

        const midVisit = state.phase === "confirming" || state.phase === "asking" || state.phase === "cancelling";
        const stt = sttMs.current;
        sttMs.current = undefined;
        const understandFrom = performance.now();
        const understood = await understand(text, {
          today: b.today,
          patients: current.patients,
          hint: state.phase === "asking" ? (state.pending ?? undefined) : undefined,
          nameKnown: midVisit && !!state.draft?.values.name,
          phase: state.phase,
          useLlm: b.caps.llm,
          lang,
        });
        if (mine !== run.current) return;
        const understandMs = Math.round(performance.now() - understandFrom);

        const out = step(state, understood, {
          today: b.today,
          patients: current.patients,
          visits: current.visits,
          now: Date.now(),
          newId,
        });
        flowRef.current = out.state;
        setFlow(out.state);
        if (out.saved) {
          const next = addVisit(current, out.saved, out.newPatient);
          dbRef.current = next;
          setDb(next);
          saveDb(next);
          setLastSaved(out.saved);
          void playCue("saved");
        }
        if (out.say.length) setLines(out.say);

        setUi("speaking");
        const speakFrom = performance.now();
        let speakMs: number | undefined;
        await speaker.current?.speakAll(
          out.say.map((l) => l.text[lang]),
          lang,
          () => {
            speakMs = Math.round(performance.now() - speakFrom);
            const turn: TurnTiming = { stt, understand: understandMs, speak: speakMs, source: understood.source };
            setTiming(turn);
            console.info("[bol-didi] turn ms", { ...turn, total: (stt ?? 0) + understandMs + speakMs });
          },
        );
        if (speakMs === undefined) setTiming({ stt, understand: understandMs, source: understood.source });
        if (mine !== run.current) return;

        // The reply window: the mic opens by itself for six seconds.
        const mode = sttMode();
        if (!out.listen || mode === "none") {
          setUi("idle");
          return;
        }
        // The tone first, so it is not in the recording.
        await playCue("open");
        if (mine !== run.current) return;
        setUi("listening");
        const s = listen(mode, { lang: voiceRef.current, onInterim: setInterim, onLevel: setMicLevel, onTranscribed });
        session.current = s;
        tapSession.current = true;
        s.autoStop({ silenceMs: 1400, waitMs: 6000 });
        try {
          const reply = await s.result;
          if (mine !== run.current) return;
          void playCue("close");
          if (!reply.trim()) {
            setUi("idle");
            return;
          }
          text = reply;
        } catch (err) {
          if (mine === run.current) report(err);
          return;
        }
      }
    },
    [onTranscribed, report, setMicLevel, sttMode],
  );

  /** Drop whatever is in flight and start a fresh turn. */
  const interrupt = useCallback(() => {
    run.current += 1;
    speaker.current?.cancel();
    session.current?.cancel();
    session.current = null;
    speaker.current?.unlock();
    unlockCues();
    setProblem(null);
    return run.current;
  }, []);

  const pressMic = useCallback(() => {
    if (!bootRef.current) return;
    // A second tap ends a hands-free recording.
    if (ui === "listening" && session.current && tapSession.current) {
      session.current.stop();
      return;
    }
    const mine = interrupt();
    const mode = sttMode();
    if (mode === "none") {
      report(new SttError("unsupported"));
      return;
    }
    pressedAt.current = performance.now();
    tapSession.current = false;
    setInterim("");
    void playCue("open");
    setUi("listening");
    const s = listen(mode, { lang: voiceRef.current, onInterim: setInterim, onLevel: setMicLevel, onTranscribed });
    session.current = s;
    s.result.then(
      (text) => {
        if (mine !== run.current) return;
        if (text.trim()) void playCue("close");
        void handle(text, mine);
      },
      (err) => {
        if (mine === run.current) report(err);
      },
    );
  }, [handle, interrupt, onTranscribed, report, setMicLevel, sttMode, ui]);

  const releaseMic = useCallback(() => {
    const s = session.current;
    if (!s || tapSession.current || !pressedAt.current) return;
    const held = performance.now() - pressedAt.current;
    pressedAt.current = 0;
    if (held >= TAP_MS) {
      s.stop();
    } else {
      tapSession.current = true;
      s.autoStop({ silenceMs: 1600, waitMs: 8000 });
    }
  }, []);

  const submitText = useCallback(
    (text: string) => {
      if (!text.trim() || !bootRef.current) return;
      const mine = interrupt();
      void handle(text.trim(), mine);
    },
    [handle, interrupt],
  );

  const replay = useCallback(() => {
    if (!lines.length) return;
    interrupt();
    setUi("speaking");
    const mine = run.current;
    const lang = voiceRef.current;
    void speaker.current
      ?.speakAll(
        lines.map((l) => l.text[lang]),
        lang,
      )
      .then(() => {
        if (mine === run.current) setUi("idle");
      });
  }, [interrupt, lines]);

  const speakField = useCallback(
    (field: FieldKey) => {
      const draft = flowRef.current.draft;
      const said = draft ? fieldSpoken(field, draft.values) : null;
      if (!said) return;
      interrupt();
      const lang = voiceRef.current;
      void speaker.current?.speakAll([said[lang]], lang);
    },
    [interrupt],
  );

  /** Open the language sheet. Whatever was playing or listening stops first. */
  const openSheet = useCallback(
    (mode: SheetMode) => {
      interrupt();
      setUi("idle");
      setSheet(mode);
    },
    [interrupt],
  );

  const pickLanguage = useCallback(
    (mode: SheetMode, lang: Lang) => {
      // Choosing the app's language also sets the speaking language; the
      // speaking language can then be changed on its own from the mic.
      const nextUi = mode === "app" ? lang : uiLang;
      const nextVoice = lang;
      if (mode === "app") setUiLang(lang);
      setVoiceLang(nextVoice);
      voiceRef.current = nextVoice;
      setProblem(null);
      setSheet(null);
      try {
        window.localStorage.setItem(LANG_KEY, JSON.stringify({ ui: nextUi, voice: nextVoice }));
      } catch {
        // Not saved: the choice still holds for this visit to the page.
      }
    },
    [uiLang],
  );

  const reset = useCallback(() => {
    const b = bootRef.current;
    if (!b) return;
    interrupt();
    const fresh = resetDb(b.today);
    dbRef.current = fresh;
    setDb(fresh);
    flowRef.current = initialState();
    setFlow(flowRef.current);
    setLines([]);
    setHeard("");
    setLastSaved(null);
    setUi("idle");
  }, [interrupt]);

  const saved = flow.phase === "saved";
  // A saved visit ends with its alerts, which sit at the top of the page on a phone.
  useEffect(() => {
    if (saved && window.matchMedia("(max-width: 959px)").matches) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [saved]);

  const alerts = saved && lastSaved ? lastSaved.alerts : [];
  // Alerts get their own banner once the visit is saved, so they are not repeated in the conversation.
  const shownLines = alerts.length ? lines.filter((l) => !l.tone || l.tone === "plain") : lines;
  const hostedStt = !!boot?.caps.stt && !hostedSttDown;
  const hosted = !!boot && (boot.caps.stt || boot.caps.llm || boot.caps.tts);
  const busy = ui === "speaking" || ui === "thinking";
  const voiceName = LANG_INFO[voiceLang].native;

  const steps = boot
    ? [
        {
          step: t.stepListen,
          engine: hostedStt ? "ElevenLabs Scribe" : boot.browserStt ? t.engineBrowserStt : t.engineNoStt,
          note: hostedStt ? t.noteHostedStt : boot.browserStt ? t.keyNotSet("ElevenLabs") : `${t.noteUseChrome} ${t.keyNotSet("ElevenLabs")}`,
          hosted: hostedStt,
          ms: timing?.stt,
        },
        {
          step: t.stepUnderstand,
          engine: boot.caps.llm ? "Claude" : t.engineRules,
          note: boot.caps.llm ? t.noteClaude : t.keyNotSet("Anthropic"),
          hosted: boot.caps.llm,
          ms: timing?.understand,
        },
        {
          step: t.stepSpeak,
          engine: boot.caps.tts ? "ElevenLabs" : boot.voices.has(voiceLang) ? t.engineBrowserVoice : t.engineTextOnly,
          note: boot.caps.tts
            ? t.noteHostedVoice
            : boot.voices.has(voiceLang)
              ? t.keyNotSet("ElevenLabs")
              : `${t.noteNoVoice(voiceName)} ${t.keyNotSet("ElevenLabs")}`,
          hosted: boot.caps.tts,
          ms: timing?.speak,
        },
      ]
    : [];

  return (
    <div className="app">
      <header className="bar">
        <div className="bar-in">
          <div className="brand">
            <MarkIcon />
            <div>
              <p className="wordmark">{t.brand}</p>
              <p className="tagline">{t.tagline}</p>
            </div>
          </div>
          <button type="button" className="lang-pill" onClick={() => openSheet("app")} aria-label={`${t.changeLanguage}: ${LANG_INFO[uiLang].native}`}>
            <GlobeIcon />
            <span lang={uiLang}>{LANG_INFO[uiLang].native}</span>
            <ChevronIcon />
          </button>
        </div>
      </header>

      <main className="stage">
        <div className="col-speak">
          <section className="talk" aria-live="polite">
            {boot && (
              <a className="mode" href="#running" data-hosted={hosted || undefined}>
                <i aria-hidden="true" />
                {hosted ? t.modeHosted : t.modeBrowser}
              </a>
            )}
            {lines.length === 0 && !heard && !interim ? (
              <p className="hint">{t.hint}</p>
            ) : (
              <div className="turns">
                {(interim || heard) && (
                  <div className="turn turn-you" data-live={(ui === "listening" && !!interim) || undefined}>
                    <p className="who">{t.youSaid}</p>
                    <p className="said" lang={voiceLang}>
                      {interim || heard}
                    </p>
                  </div>
                )}
                {shownLines.length > 0 && (
                  <div className="turn turn-app" data-speaking={ui === "speaking" || undefined}>
                    <p className="who">
                      {t.appSaid}
                      <span className="bars" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                    </p>
                    {shownLines.map((l, i) => (
                      <p key={`${i}-${l.text.en}`} className="app-line" data-tone={l.tone}>
                        {l.text[uiLang]}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
            {problem && (
              <p className="notice" role="status">
                {problemText(t, problem, voiceLang)}
              </p>
            )}
          </section>

          {alerts.length > 0 && (
            <section className="alerts" role="alert">
              {alerts.map((a) => (
                <p key={a.code} data-level={a.level}>
                  <AlertIcon size={24} />
                  <span>{alertText(a)[uiLang]}</span>
                </p>
              ))}
            </section>
          )}

          <section className="dock" aria-label={t.holdToSpeak}>
            <p className="status" data-ui={ui}>
              {statusText(ui, flow, t)}
            </p>
            <div className="dock-row">
              <button type="button" className="side side-lang" onClick={() => openSheet("voice")} aria-label={`${t.speakIn}: ${voiceName}`}>
                <span className="side-top">{t.speakIn}</span>
                <span className="side-main" lang={voiceLang}>
                  {voiceName}
                  <ChevronIcon size={14} />
                </span>
              </button>
              <button
                ref={micRef}
                type="button"
                className="mic"
                data-ui={ui}
                disabled={!boot}
                aria-label={ui === "listening" ? t.stopListening : t.holdToSpeak}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  pressMic();
                }}
                onPointerUp={releaseMic}
                onPointerCancel={releaseMic}
                onContextMenu={(e) => e.preventDefault()}
                onKeyDown={(e) => {
                  if ((e.key === " " || e.key === "Enter") && !e.repeat) {
                    e.preventDefault();
                    pressMic();
                  }
                }}
                onKeyUp={(e) => {
                  if (e.key === " " || e.key === "Enter") releaseMic();
                }}
              >
                <span className="mic-ring" aria-hidden="true" />
                {busy ? <StopIcon size={36} /> : <MicIcon size={40} />}
              </button>
              <button type="button" className="side" onClick={replay} disabled={!lines.length}>
                <SpeakerIcon />
                <span className="side-main">{t.replay}</span>
              </button>
            </div>
          </section>

          <section className="try" aria-labelledby="try-title">
            <h2 id="try-title" className="section-title">
              {t.tryTitle}
            </h2>
            <p className="try-note">{t.tryNote}</p>
            <ul className="chips">
              {samplesFor(flow, voicePack, t).map((s) => (
                <li key={s.text}>
                  <button type="button" className="chip" disabled={!boot} onClick={() => submitText(s.text)}>
                    <span className="chip-go">
                      <PlayIcon />
                    </span>
                    <span className="chip-body">
                      <span className="chip-label">{s.label}</span>
                      <span className="chip-text" lang={voiceLang}>
                        {s.text}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <form
              className="type"
              onSubmit={(e) => {
                e.preventDefault();
                submitText(typed);
                setTyped("");
              }}
            >
              <label htmlFor="typed">{t.typeLabel}</label>
              <div className="type-row">
                <input
                  id="typed"
                  ref={typeRef}
                  value={typed}
                  lang={voiceLang}
                  placeholder={voicePack.ui.typePlaceholder}
                  onChange={(e) => setTyped(e.target.value)}
                  autoComplete="off"
                />
                <button type="submit" disabled={!typed.trim() || !boot} aria-label={t.send}>
                  <SendIcon />
                </button>
              </div>
            </form>
          </section>
        </div>

        <div className="col-record">
          <VisitCard
            draft={flow.draft}
            asking={flow.phase === "asking" ? flow.pending : null}
            saved={saved}
            today={boot?.today ?? todayIso()}
            lang={uiLang}
            onSpeak={speakField}
          />

          {db && boot ? <Registers db={db} today={boot.today} newest={lastSaved?.id ?? null} lang={uiLang} /> : <div className="books books-loading" />}

          {boot && (
            <details className="running" id="running">
              <summary>{t.runningTitle}</summary>
              <ol className="pipe">
                {steps.map((st) => (
                  <li key={st.step} data-hosted={st.hosted || undefined}>
                    <p className="pipe-step">{st.step}</p>
                    <p className="pipe-engine">{st.engine}</p>
                    <p className="pipe-note">{st.note}</p>
                    {st.ms !== undefined && <p className="pipe-ms">{st.ms} ms</p>}
                  </li>
                ))}
              </ol>
              {timing && (
                <p className="pipe-total">
                  Σ {(timing.stt ?? 0) + timing.understand + (timing.speak ?? 0)} ms · {timing.source}
                </p>
              )}
              <p className="fine">{t.fineprint}</p>
              <button type="button" className="reset" onClick={reset}>
                {t.reset}
              </button>
            </details>
          )}
        </div>
      </main>

      <LanguageSheet mode={sheet} uiLang={uiLang} voiceLang={voiceLang} onPick={pickLanguage} onClose={() => setSheet(null)} />
    </div>
  );
}
