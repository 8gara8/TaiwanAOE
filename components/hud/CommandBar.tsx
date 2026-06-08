"use client";

import { COMBAT_TYPES, COSTS, LABELS } from "@/game/config";
import type { Blessing, EntityType, HudSnapshot } from "@/game/types";

interface Props {
  hud: HudSnapshot;
  onTrain: (t: EntityType) => void;
  onOpenBuild: () => void;
  onBuyBlessing: (b: Blessing) => void;
}

function CostTag({ id }: { id: string }) {
  const c = COSTS[id];
  if (!c) return null;
  return (
    <span className="ml-1 font-mono text-[10px] text-text-2">
      {c.ingredients > 0 && <>🥬{c.ingredients} </>}
      {c.ntd > 0 && <>💵{c.ntd}</>}
    </span>
  );
}

function ActionButton({
  id,
  label,
  affordable,
  onClick,
}: {
  id?: string;
  label: string;
  affordable: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={!affordable}
      className={`flex min-w-[120px] flex-col items-start rounded-token border px-3 py-2 text-left text-sm transition ${
        affordable
          ? "border-primary bg-surface-2 text-text hover:bg-border"
          : "cursor-not-allowed border-border bg-surface text-text-2 opacity-50"
      }`}
    >
      <span className="font-medium">{label}</span>
      {id && <CostTag id={id} />}
    </button>
  );
}

export default function CommandBar({ hud, onTrain, onOpenBuild, onBuyBlessing }: Props) {
  const sel = hud.selection;

  let content: React.ReactNode;

  if (sel === null) {
    content = (
      <Hint text="點選或框選你的單位 · Select or box-select your units · 右鍵下令 right-click to command" />
    );
  } else if (sel === "multi") {
    content = (
      <Hint text="🖱️ 右鍵移動 / 攻擊 · Right-click to move or attack the selected group" />
    );
  } else if (sel.type === "wholesale_truck") {
    content = (
      <ActionButton
        id="vendor_auntie"
        label={`👩‍🍳 訓練攤販阿姨 Vendor`}
        affordable={hud.affordable["vendor_auntie"]}
        onClick={() => onTrain("vendor_auntie")}
      />
    );
  } else if (sel.type === "claw_arcade") {
    content = (
      <>
        {COMBAT_TYPES.map((t) => (
          <ActionButton
            key={t}
            id={t}
            label={`${LABELS[t].icon} ${LABELS[t].zh}`}
            affordable={hud.affordable[t]}
            onClick={() => onTrain(t)}
          />
        ))}
      </>
    );
  } else if (sel.type === "temple") {
    const blessings: Blessing[] = ["extra_msg", "free_refills", "lucky_draw"];
    const available = blessings.filter((b) => !hud.blessings.includes(b));
    content =
      available.length > 0 ? (
        <>
          {available.map((b) => (
            <ActionButton
              key={b}
              id={b}
              label={`${LABELS[b].icon} ${LABELS[b].zh}`}
              affordable={hud.affordable[b]}
              onClick={() => onBuyBlessing(b)}
            />
          ))}
        </>
      ) : (
        <Hint text="🙏 三項加持已全數求得 · All blessings acquired" />
      );
  } else if (sel.type === "vendor_auntie") {
    content = (
      <ActionButton
        label="🏗️ 蓋建築… Build…"
        affordable
        onClick={onOpenBuild}
      />
    );
  } else if (sel.kind === "unit") {
    content = <Hint text="🖱️ 右鍵攻擊敵人 · Right-click an enemy to attack" />;
  } else {
    content = <Hint text={`${LABELS[sel.type].icon} ${LABELS[sel.type].zh}`} />;
  }

  return (
    <div className="absolute inset-x-0 bottom-0 flex h-24 items-center gap-3 overflow-x-auto border-t-2 border-secondary bg-surface/90 px-4 backdrop-blur">
      {content}
    </div>
  );
}

function Hint({ text }: { text: string }) {
  return <span className="text-sm text-text-2">{text}</span>;
}
