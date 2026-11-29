"use client";

import { useEffect, useRef } from "react";
import { CheckIcon, CloseIcon } from "./icons";
import { LANG_INFO, LANGS, PACKS, type Lang } from "@/lib/i18n";

export type SheetMode = "app" | "voice";

interface Props {
  mode: SheetMode | null;
  uiLang: Lang;
  voiceLang: Lang;
  onPick: (mode: SheetMode, lang: Lang) => void;
  onClose: () => void;
}

const displayNames = new Map<Lang, Intl.DisplayNames | null>();

/** A language's name in the language the screen is in: "Tamil", "तमिल". */
function languageName(l: Lang, uiLang: Lang): string {
  if (uiLang === "en") return LANG_INFO[l].english;
  if (!displayNames.has(uiLang)) {
    try {
      displayNames.set(uiLang, new Intl.DisplayNames([LANG_INFO[uiLang].locale], { type: "language" }));
    } catch {
      displayNames.set(uiLang, null);
    }
  }
  return displayNames.get(uiLang)?.of(l) ?? LANG_INFO[l].english;
}

/** The language picker: every language written in its own script, as big as a button can be. */
export function LanguageSheet({ mode, uiLang, voiceLang, onPick, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = PACKS[uiLang].ui;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (mode && !d.open) d.showModal();
    if (!mode && d.open) d.close();
  }, [mode]);

  const current = mode === "voice" ? voiceLang : uiLang;

  return (
    <dialog
      ref={ref}
      className="sheet-dialog"
      aria-labelledby="lang-title"
      onClose={onClose}
      onClick={(e) => {
        // A tap on the backdrop closes the sheet.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {mode && (
        <div className="lang-sheet">
          <div className="lang-head">
            <div>
              <h2 id="lang-title">{mode === "voice" ? t.languageVoice : t.languageApp}</h2>
              <p>{mode === "voice" ? t.languageVoiceNote : t.languageAppNote}</p>
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label={t.close}>
              <CloseIcon />
            </button>
          </div>
          <ul className="lang-grid">
            {LANGS.map((l) => (
              <li key={l}>
                <button
                  type="button"
                  className="lang-tile"
                  lang={l}
                  aria-pressed={l === current}
                  onClick={() => onPick(mode, l)}
                >
                  <span className="lang-native">{LANG_INFO[l].native}</span>
                  {l !== uiLang && (
                    <span className="lang-local" lang={uiLang}>
                      {languageName(l, uiLang)}
                    </span>
                  )}
                  {l === current && (
                    <span className="lang-check">
                      <CheckIcon size={18} />
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </dialog>
  );
}
