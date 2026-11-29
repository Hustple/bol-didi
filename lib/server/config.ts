// Server-side settings. Every key is optional: with none set the app runs in
// browser voice mode, and each hosted feature reports "key not set".

function secret(name: string): string {
  const value = (process.env[name] ?? "").trim();
  // A value copied straight from .env.example is not a key.
  if (!value || /^your[-_]/i.test(value) || /placeholder|changeme|xxxx/i.test(value)) return "";
  return value;
}

function setting(name: string, fallback: string): string {
  return (process.env[name] ?? "").trim() || fallback;
}

export function config() {
  return {
    anthropicKey: secret("ANTHROPIC_API_KEY"),
    anthropicModel: setting("ANTHROPIC_MODEL", "claude-opus-5-5"),
    elevenKey: secret("ELEVENLABS_API_KEY"),
    sttModel: setting("ELEVENLABS_STT_MODEL", "scribe_v3"),
    /** Empty means let the provider detect the language, which suits mixed speech. */
    sttLanguage: setting("ELEVENLABS_STT_LANGUAGE", ""),
    ttsModel: setting("ELEVENLABS_TTS_MODEL", "eleven_flash_v2_5"),
    ttsVoice: setting("ELEVENLABS_VOICE_ID", ""),
  };
}

export interface Capabilities {
  /** Hosted speech-to-text is available. */
  stt: boolean;
  /** Hosted text-to-speech is available. */
  tts: boolean;
  /** Language-model field extraction is available. */
  llm: boolean;
}

export function capabilities(): Capabilities {
  const c = config();
  return { stt: !!c.elevenKey, tts: !!c.elevenKey, llm: !!c.anthropicKey };
}

/** The uniform reply for a hosted feature whose key is missing. */
export function keyNotSet(name: string): Response {
  return Response.json({ error: "key_not_set", message: `${name} key not set` }, { status: 503 });
}
