"use client";

import type { HudSnapshot } from "@/game/types";

function fmtTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface Props {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onMenu: () => void;
}

export default function ResourceBar({ hud, muted, onToggleMute, onMenu }: Props) {
  const capped = hud.pop >= hud.popCap;
  return (
    <div className="absolute inset-x-0 top-0 flex h-14 items-center gap-4 border-b-2 border-secondary bg-surface/90 px-4 font-mono text-sm text-text backdrop-blur">
      <span className="font-display text-base font-extrabold tracking-wide text-primary">
        夜市帝國
      </span>

      <Stat icon="🥬" label="食材" value={hud.ingredients} />
      <Stat icon="💵" label="NT$" value={hud.ntd} />
      <span
        className={`flex items-center gap-1 ${capped ? "text-error" : "text-text"}`}
        title="機車格 Population"
      >
        🛵 {hud.pop}/{hud.popCap}
      </span>

      {hud.typhoon && (
        <span className="animate-pulse rounded-token bg-error/20 px-2 py-0.5 text-xs text-error">
          🌀 颱風 Typhoon
        </span>
      )}

      <span className="ml-auto flex items-center gap-1 text-accent" title="Elapsed">
        ⏱ {fmtTime(hud.elapsedMs)}
      </span>

      <button
        onClick={onToggleMute}
        className="rounded-token border border-border bg-surface-2 px-2 py-1 text-xs hover:bg-border"
        title="Mute / Unmute"
      >
        {muted ? "🔇" : "🔊"}
      </button>
      <button
        onClick={onMenu}
        className="rounded-token border border-border bg-surface-2 px-2 py-1 text-xs hover:bg-border"
        title="Menu / Help (H)"
      >
        ☰ 選單
      </button>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: string; label: string; value: number }) {
  return (
    <span className="flex items-center gap-1" title={label}>
      {icon} {value}
    </span>
  );
}
