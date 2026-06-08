"use client";

function fmtTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface Props {
  status: "won" | "lost";
  elapsedMs: number;
  bestMs?: number;
  onAgain: () => void;
  onMenu: () => void;
}

export default function EndModal({ status, elapsedMs, bestMs, onAgain, onMenu }: Props) {
  const won = status === "won";
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm">
      <div
        className={`w-[min(520px,92%)] rounded-token border-2 ${
          won ? "border-success" : "border-error"
        } bg-surface p-8 text-center shadow-2xl`}
      >
        <div className="text-5xl">{won ? "🏆🎉" : "💀"}</div>
        <h1
          className={`mt-3 font-display text-3xl font-extrabold ${
            won ? "text-success" : "text-error"
          }`}
        >
          {won ? "夜市霸主！ Victory!" : "夜市倒店… Defeat"}
        </h1>
        <p className="mt-2 text-sm text-text-2">
          {won
            ? "你踏平了隔壁夜市的批發貨車。 You crushed the rival wholesale truck!"
            : "你的批發貨車被摧毀了。 Your wholesale truck was destroyed."}
        </p>

        <div className="mt-5 space-y-1 font-mono text-text">
          <div>
            ⏱ 用時 Time: <b className="text-accent">{fmtTime(elapsedMs)}</b>
          </div>
          {bestMs !== undefined && (
            <div className="text-sm text-text-2">
              🥇 最佳 Best: {fmtTime(bestMs)}
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-center gap-3">
          <button
            onClick={onAgain}
            className="rounded-token bg-primary px-6 py-2 font-bold text-bg transition hover:brightness-110"
          >
            🔁 再來一場 Play Again
          </button>
          <button
            onClick={onMenu}
            className="rounded-token border border-border bg-surface-2 px-6 py-2 text-text transition hover:bg-border"
          >
            🏠 主選單 Menu
          </button>
        </div>
      </div>
    </div>
  );
}
