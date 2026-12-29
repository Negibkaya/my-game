import "@fontsource/dela-gothic-one/latin-400.css";
import "@fontsource/dela-gothic-one/cyrillic-400.css";
import "@fontsource/golos-text/latin-500.css";
import "@fontsource/golos-text/cyrillic-500.css";
import { useState } from "react";

const FILES = [
  {
    href: "video/mortis-reel.mp4",
    title: "Основной ролик",
    note: "1080×1920, для публикации в Reels, TikTok и Shorts",
  },
  {
    href: "video/mortis-reel-preview.mp4",
    title: "Превью",
    note: "540×960, лёгкий файл, чтобы быстро посмотреть или отправить",
  },
];

const CAPTION = `This skeleton king splits the island with one swing 💀👑
OBVAL: a browser arena that falls apart under your feet.
No download. Link in bio.
Which hero should be next?

#indiegame #gamedev #browsergame #indiedev #gaming`;

export default function App() {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CAPTION);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#1b1230] px-5 py-10 text-white [font-family:'Golos_Text',system-ui,sans-serif]">
      <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[minmax(0,380px)_1fr] md:items-start">
        <video
          className="mx-auto aspect-[9/16] w-full max-w-[380px] rounded-2xl bg-black"
          src="video/mortis-reel-preview.mp4"
          poster="video/poster.jpg"
          controls
          playsInline
          preload="metadata"
        />

        <div>
          <h1 className="text-4xl leading-tight [font-family:'Dela_Gothic_One',sans-serif] md:text-5xl">
            Мортис
            <span className="block text-[#6dffb4]">ролик для релиза</span>
          </h1>
          <p className="mt-4 text-lg text-white/70">
            26 секунд. Снято на движке игры «Обвал», тексты на английском.
          </p>

          <ul className="mt-8 divide-y divide-white/10 border-y border-white/10">
            {FILES.map((f) => (
              <li key={f.href} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="text-xl">{f.title}</p>
                  <p className="text-sm text-white/60">{f.note}</p>
                </div>
                <a
                  href={f.href}
                  download
                  className="rounded-xl bg-white px-5 py-3 text-[#1b1230] shadow-[0_4px_0_#9a8fb4] active:translate-y-1 active:shadow-none"
                >
                  Скачать MP4
                </a>
              </li>
            ))}
          </ul>

          <h2 className="mt-8 text-xl text-[#ffd35a]">Подпись к посту</h2>
          <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-white/5 p-4 font-[inherit] text-white/90">
            {CAPTION}
          </pre>
          <button onClick={copy} className="mt-3 cursor-pointer rounded-lg border border-white/25 px-4 py-2 hover:bg-white/10">
            {copied ? "Скопировано" : "Скопировать"}
          </button>
        </div>
      </div>
    </main>
  );
}
