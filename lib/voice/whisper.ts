// Listening with no network: Whisper, running on the phone.
//
// Downloaded once, on Wi-Fi, when she asks for it (8-bit). Phones get Whisper
// base (about 80 MB): small (about 250 MB) runs out of memory in a phone
// browser and the download fails. Computers keep small, which hears better. The
// files stay in the browser's cache, so after that it works in airplane mode.
// It only turns speech into text: understanding stays with the rule reader
// and danger stays with the fixed clinical rules, exactly as online.

import { LANG_INFO, type Lang } from "../i18n/langs";

const SMALL = { id: "onnx-community/whisper-small", mb: 250 };
const BASE = { id: "onnx-community/whisper-base", mb: 80 };

function onPhone(): boolean {
  if (typeof navigator === "undefined") return false;
  const n = navigator as Navigator & { userAgentData?: { mobile?: boolean }; deviceMemory?: number };
  if (n.userAgentData?.mobile) return true;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(n.userAgent)) return true;
  // iPads report themselves as Macs; a touch screen gives them away.
  if (/Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1) return true;
  return (n.deviceMemory ?? 8) <= 4;
}

function model() {
  return onPhone() ? BASE : SMALL;
}

/** The model this device downloads. */
export function whisperModel(): string {
  return model().id;
}

/** About how many MB the download is on this device. */
export function whisperSizeMb(): number {
  return model().mb;
}
const READY_KEY = "boldidi.whisper";
/** Whisper's own names for our languages. */
const WHISPER_LANG: Record<Lang, string> = {
  en: "english", hi: "hindi", bn: "bengali", mr: "marathi", te: "telugu",
  ta: "tamil", gu: "gujarati", kn: "kannada", ml: "malayalam", pa: "punjabi",
};

export type WhisperState =
  | { kind: "none" }
  | { kind: "loading"; percent: number }
  | { kind: "ready" }
  | { kind: "error"; message: string };

type Transcriber = (audio: Float32Array, opts: Record<string, unknown>) => Promise<{ text: string } | { text: string }[]>;

let state: WhisperState = { kind: "none" };
let asr: Transcriber | null = null;
let loading: Promise<Transcriber> | null = null;
const listeners = new Set<(s: WhisperState) => void>();

function set(s: WhisperState) {
  state = s;
  listeners.forEach((l) => l(s));
}

export function whisperState(): WhisperState {
  return state;
}

export function onWhisper(fn: (s: WhisperState) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** She has downloaded it on this phone before (the files are in the cache). */
export function whisperDownloaded(): boolean {
  try {
    return window.localStorage.getItem(READY_KEY) === model().id;
  } catch {
    return false;
  }
}

export function whisperSupported(): boolean {
  return typeof window !== "undefined" && typeof WebAssembly === "object" && !!navigator.mediaDevices?.getUserMedia;
}

/** Load the model: downloads it the first time, reads the cache after that. */
export function loadWhisper(): Promise<Transcriber> {
  if (asr) return Promise.resolve(asr);
  if (loading) return loading;
  set({ kind: "loading", percent: 0 });
  loading = (async () => {
    const { pipeline, env } = await import("@huggingface/transformers");
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    // The runtime's own files are served by us, so they work offline too.
    const wasm = env.backends.onnx.wasm;
    if (wasm) {
      wasm.wasmPaths = "/ort/";
      // Safari on iPhone and iPad runs out of memory with the threaded runtime: one thread there.
      if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent))) wasm.numThreads = 1;
    }
    const sizes = new Map<string, { loaded: number; total: number }>();
    const p = await pipeline("automatic-speech-recognition", model().id, {
      device: "wasm",
      dtype: { encoder_model: "q8", decoder_model_merged: "q8" },
      progress_callback: (e: { status: string; file?: string; loaded?: number; total?: number }) => {
        if (e.status !== "progress" || !e.file || !e.total) return;
        sizes.set(e.file, { loaded: e.loaded ?? 0, total: e.total });
        let loaded = 0;
        let total = 0;
        sizes.forEach((v) => {
          loaded += v.loaded;
          total += v.total;
        });
        set({ kind: "loading", percent: Math.min(99, Math.round((loaded / total) * 100)) });
      },
    });
    asr = p as unknown as Transcriber;
    try {
      window.localStorage.setItem(READY_KEY, model().id);
    } catch {
      // Storage blocked: it still works this session.
    }
    set({ kind: "ready" });
    return asr;
  })().catch((err: unknown) => {
    loading = null;
    set({ kind: "error", message: err instanceof Error ? err.message : String(err) });
    throw err;
  });
  return loading;
}

/** Forget the model and free the space it takes on the phone. */
export async function removeWhisper(): Promise<void> {
  asr = null;
  loading = null;
  try {
    window.localStorage.removeItem(READY_KEY);
    const c = await caches.open("transformers-cache");
    const keys = await c.keys();
    await Promise.all(keys.filter((r) => r.url.includes("whisper")).map((r) => c.delete(r)));
  } catch {
    // Nothing to remove.
  }
  set({ kind: "none" });
}

/** A recording (any format the browser can play) as 16 kHz mono samples. */
async function toSamples(blob: Blob): Promise<Float32Array> {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (audio.numberOfChannels === 1) return audio.getChannelData(0);
    const a = audio.getChannelData(0);
    const b = audio.getChannelData(1);
    const mono = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) mono[i] = (a[i] + b[i]) / 2;
    return mono;
  } finally {
    void ctx.close();
  }
}

/** Turn a recording into text in her language, on the phone. */
export async function transcribeLocally(blob: Blob, lang: Lang): Promise<string> {
  const run = await loadWhisper();
  const samples = await toSamples(blob);
  const out = await run(samples, { language: WHISPER_LANG[lang] ?? LANG_INFO[lang].english.toLowerCase(), task: "transcribe" });
  const text = Array.isArray(out) ? out.map((o) => o.text).join(" ") : out.text;
  return text.trim();
}
