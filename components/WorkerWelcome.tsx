import { PACKS, type Lang } from "@/lib/i18n";
import { workerWords } from "@/lib/i18n/worker";

export function WorkerWelcome({ lang, name }: { lang: Lang; name: string }) {
  return (
    <div className="welcome">
      <div>
        <h1>{PACKS[lang].ui.hello(name.trim())}</h1>
        <p>{workerWords(lang).hint}</p>
      </div>
      <svg aria-hidden="true" viewBox="0 0 136 112" width="136" height="112" fill="none">
        <circle cx="81" cy="41" r="29" fill="#ffc74c" />
        <path
          d="M40 29q6-6 12 0q3-12 12-11M12 46q6-5 10 1q4-8 12-7"
          stroke="#4e6091"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path d="M1 87Q55 33 140 68V113H0" fill="#a7d0ad" />
        <path d="M0 108Q74 101 136 53V112H0" fill="#5eac8d" />
        <path d="M35 113Q104 92 74 81Q135 94 77 113" fill="#fff2ba" />
        <path d="M52 83V58L71 43L92 58V83Z" fill="#fff8e8" />
        <path d="M92 83V58L71 43H99L118 58V83" fill="#ffcf97" />
        <path d="M45 60L71 39H101L125 60H92L71 45L52 60Z" fill="#bb5039" />
        <path d="M65 83V66H77V83M101 66H110V74H101Z" fill="#48456a" />
        <ellipse cx="32" cy="62" rx="15" ry="27" fill="#24806d" />
        <path d="M32 91V54M32 75L40 66M32 65L25 58" stroke="#194f4a" strokeWidth="3" strokeLinecap="round" />
        <path d="M15 96Q15 81 26 87Q35 73 44 89Q59 87 58 96M105 102Q107 86 119 89Q126 74 136 82V102" fill="#276b59" />
      </svg>
    </div>
  );
}
