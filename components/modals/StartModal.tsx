"use client";

interface Props {
  onStart: () => void;
  onHowTo: () => void;
}

export default function StartModal({ onStart, onHowTo }: Props) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="w-[min(560px,92%)] rounded-token border-2 border-primary bg-surface p-8 text-center shadow-2xl">
        <div className="text-5xl">🏮🍢🛵</div>
        <h1 className="mt-3 font-display text-4xl font-extrabold text-primary">
          夜市帝國
        </h1>
        <p className="font-display text-lg font-bold tracking-wide text-secondary">
          Age of Night Markets
        </p>
        <p className="mx-auto mt-4 max-w-sm text-sm text-text-2">
          經營你的台灣夜市，蓋起攤位、訓練阿姨與機車陣頭大軍，摧毀對手的批發貨車！
          <br />
          Run your night market, raise an army of aunties &amp; scooter gangsters, and
          smash the rival&apos;s wholesale truck.
        </p>

        <div className="mt-6 flex flex-col items-center gap-3">
          <button
            onClick={onStart}
            className="rounded-token bg-primary px-10 py-3 text-lg font-bold text-bg shadow-lg transition hover:brightness-110"
          >
            ⚔️ 開戰 Start
          </button>
          <button
            onClick={onHowTo}
            className="text-sm text-secondary underline-offset-2 hover:underline"
          >
            ❔ 怎麼玩 How to Play
          </button>
        </div>
      </div>
    </div>
  );
}
