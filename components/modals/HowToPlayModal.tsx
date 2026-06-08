"use client";

import { LABELS } from "@/game/config";
import type { EntityType } from "@/game/types";

const legend: { type: EntityType; note: string }[] = [
  { type: "wholesale_truck", note: "你的本部 · drop-off & vendor training. 守住它！" },
  { type: "vendor_auntie", note: "採集食材、蓋建築 · gathers & builds" },
  { type: "food_stall", note: "持續產生 NT$ · NT$ income" },
  { type: "scooter_parking", note: "提高人口上限 · +pop cap" },
  { type: "claw_arcade", note: "訓練戰鬥單位 · trains fighters" },
  { type: "temple", note: "購買加持 · buy blessings" },
  { type: "betel_beauty", note: "遠程射手 · ranged" },
  { type: "dance_auntie", note: "肉盾＋推擠 · tank + shove" },
  { type: "scooter_gangster", note: "快速近戰 · fast melee" },
];

export default function HowToPlayModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="max-h-[90%] w-[min(640px,96%)] overflow-y-auto rounded-token border-2 border-secondary bg-surface p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-secondary">
            ❔ 怎麼玩 How to Play
          </h2>
          <button
            onClick={onClose}
            className="rounded-token border border-border px-3 py-1 text-sm text-text-2 hover:bg-border"
          >
            ✕ 關閉
          </button>
        </div>

        <ul className="space-y-2 text-sm text-text-2">
          <li>
            🖱️ <b className="text-text">左鍵</b> 框選 / 點選你的單位 · drag or click to
            select.
          </li>
          <li>
            🖱️ <b className="text-text">右鍵</b> 下令：移動、採集（🥬）、攻擊敵人 ·
            right-click to move / gather / attack.
          </li>
          <li>
            🏗️ 選一位攤販阿姨 →「蓋建築」→ 點地圖放置 · select a vendor, open Build,
            click the map.
          </li>
          <li>
            🎯 目標：摧毀對方的 🚚 批發貨車。你的貨車被毀就輸了 · destroy the rival
            truck; don&apos;t lose yours.
          </li>
          <li>⌨️ Esc 取消 · H 開關說明.</li>
        </ul>

        <h3 className="mb-2 mt-5 font-display text-lg font-bold text-accent">圖例 Legend</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {legend.map((l) => (
            <div
              key={l.type}
              className="flex items-center gap-3 rounded-token border border-border bg-surface-2 px-3 py-2"
            >
              <span className="text-2xl">{LABELS[l.type].icon}</span>
              <span className="text-sm">
                <b className="text-text">{LABELS[l.type].zh}</b>
                <span className="block text-xs text-text-2">{l.note}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
