"use client";

import { BUILDING_TYPES, COSTS, LABELS } from "@/game/config";
import type { EntityType, HudSnapshot } from "@/game/types";

interface Props {
  hud: HudSnapshot;
  open: boolean;
  onPick: (t: EntityType) => void;
  onClose: () => void;
}

export default function BuildMenu({ hud, open, onPick, onClose }: Props) {
  if (!open) return null;
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        className="w-[min(680px,92%)] rounded-token border-2 border-secondary bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-secondary">
            🏗️ 蓋建築 Build Menu
          </h2>
          <button
            onClick={onClose}
            className="rounded-token border border-border px-2 py-1 text-xs text-text-2 hover:bg-border"
          >
            ✕ Esc
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {BUILDING_TYPES.map((t) => {
            const affordable = hud.affordable[t];
            const c = COSTS[t];
            return (
              <button
                key={t}
                disabled={!affordable}
                onClick={() => onPick(t)}
                className={`flex flex-col items-center gap-1 rounded-token border p-3 text-center transition ${
                  affordable
                    ? "border-primary bg-surface-2 hover:bg-border"
                    : "cursor-not-allowed border-border bg-surface opacity-50"
                }`}
              >
                <span className="text-3xl">{LABELS[t].icon}</span>
                <span className="text-sm font-medium text-text">{LABELS[t].zh}</span>
                <span className="text-[11px] text-text-2">{LABELS[t].en}</span>
                <span className="mt-1 font-mono text-[11px] text-accent">
                  {c.ingredients > 0 && <>🥬{c.ingredients} </>}
                  {c.ntd > 0 && <>💵{c.ntd}</>}
                </span>
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-center text-xs text-text-2">
          選擇後在地圖上點擊放置（需要一位攤販阿姨）· Pick one, then click the map to place it
          (a vendor will build it).
        </p>
      </div>
    </div>
  );
}
