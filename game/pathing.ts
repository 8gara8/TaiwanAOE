// MVP pathing: straight-line movement toward a target plus simple pairwise
// separation that pushes overlapping same-owner units apart. No A*.

import type { Entity, GameState } from "./types";
import { WORLD } from "./config";

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function entityDist(a: Entity, b: Entity): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Move an entity toward (tx, ty). Returns true once within `stop` distance.
export function moveToward(
  e: Entity,
  tx: number,
  ty: number,
  dt: number,
  stop = 2,
): boolean {
  const speed = e.speed ?? 0;
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d <= stop) return true;
  const step = (speed * dt) / 1000;
  if (step >= d) {
    e.x = tx;
    e.y = ty;
    return true;
  }
  e.x += (dx / d) * step;
  e.y += (dy / d) * step;
  return false;
}

// Cheap O(n^2) separation over units only. Pushes apart overlapping units.
export function applySeparation(state: GameState, dt: number): void {
  const units: Entity[] = [];
  for (const e of state.entities.values()) {
    if (e.kind === "unit" && e.state !== "dead") units.push(e);
  }
  const push = Math.min(1, dt / 16) * 0.5;
  for (let i = 0; i < units.length; i++) {
    const a = units[i];
    for (let j = i + 1; j < units.length; j++) {
      const b = units[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.radius + b.radius;
      let d = Math.hypot(dx, dy);
      if (d > 0 && d < min) {
        const overlap = (min - d) * push;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;
      } else if (d === 0) {
        // exact overlap: nudge apart deterministically
        a.x -= 0.5;
        b.x += 0.5;
      }
    }
  }
  // keep everything inside the world bounds
  for (const e of units) {
    e.x = Math.max(e.radius, Math.min(WORLD.w - e.radius, e.x));
    e.y = Math.max(e.radius, Math.min(WORLD.h - e.radius, e.y));
  }
}
