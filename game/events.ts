// Random events. MVP ships the Typhoon; the system is easy to extend.

import { TYPHOON } from "./config";
import type { GameState, Tone } from "./types";

export interface EventHost {
  addToast(text: string, tone: Tone): void;
}

export class EventSystem {
  private acc = 0;

  update(state: GameState, dt: number, host: EventHost): void {
    // End an active typhoon.
    if (state.activeEvent && state.elapsedMs >= state.activeEvent.endsAtMs) {
      state.activeEvent = undefined;
      host.addToast("🌤️ 颱風遠離，攤位恢復營業！(Typhoon passed — stalls reopen!)", "good");
    }

    this.acc += dt;
    if (this.acc >= TYPHOON.everyMs) {
      this.acc = 0;
      if (!state.activeEvent && Math.random() < TYPHOON.chance) {
        state.activeEvent = {
          type: "typhoon",
          endsAtMs: state.elapsedMs + TYPHOON.durationMs,
        };
        host.addToast("🌀 颱風來襲！攤位暫停營業 (Typhoon! Stall income paused)", "bad");
      }
    }
  }
}
