// Small localStorage helpers (best time + settings). Browser-only.

const BEST_KEY = "aonm_best_ms";
const MUTE_KEY = "aonm_muted";

export function getBestMs(): number | undefined {
  if (typeof window === "undefined") return undefined;
  const raw = window.localStorage.getItem(BEST_KEY);
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

export function setBestMs(ms: number): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(BEST_KEY, String(Math.round(ms)));
}

// Returns the (possibly updated) best time after considering a new result.
export function recordTime(ms: number): number {
  const best = getBestMs();
  if (best === undefined || ms < best) {
    setBestMs(ms);
    return ms;
  }
  return best;
}

export function getMuted(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(MUTE_KEY) === "1";
}

export function setMuted(m: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(MUTE_KEY, m ? "1" : "0");
}
