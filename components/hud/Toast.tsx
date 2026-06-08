"use client";

import type { Tone } from "@/game/types";

export interface ToastItem {
  id: string;
  text: string;
  tone: Tone;
}

const toneClass: Record<Tone, string> = {
  info: "border-secondary bg-surface-2/95 text-text",
  good: "border-success bg-surface-2/95 text-success",
  bad: "border-error bg-surface-2/95 text-error",
};

export default function Toast({ toasts }: { toasts: ToastItem[] }) {
  return (
    <div className="pointer-events-none absolute left-1/2 top-16 z-20 flex w-full max-w-md -translate-x-1/2 flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`w-full rounded-token border px-4 py-2 text-center text-sm font-medium shadow-lg ${toneClass[t.tone]}`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}
