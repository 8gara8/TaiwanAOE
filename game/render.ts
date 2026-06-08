// All canvas drawing. Pure: reads state, writes pixels. Registers itself with
// Game to dodge an import cycle.

import { LABELS, WORLD } from "./config";
import { registerRenderer, type UiView } from "./Game";
import type { Entity, GameState, Owner } from "./types";

const COLORS = {
  bg: "#140A24",
  surface: "#241638",
  surface2: "#33214F",
  border: "#4D2E73",
  primary: "#FF2E88",
  secondary: "#00E5FF",
  accent: "#FFD400",
  success: "#3DDC84",
  warning: "#FF8A3D",
  error: "#FF4D4D",
  text: "#F5F0FF",
  text2: "#B9A8D6",
};

function factionColor(owner: Owner): string {
  return owner === "player" ? COLORS.primary : COLORS.error;
}

function lerpHealthColor(t: number): string {
  // t = hp fraction (1 green → 0 red)
  const r = Math.round(255 * (1 - t) + 61 * t);
  const g = Math.round(77 * (1 - t) + 220 * t);
  const b = Math.round(77 * (1 - t) + 132 * t);
  return `rgb(${r},${g},${b})`;
}

function render(ctx: CanvasRenderingContext2D, state: GameState, ui: UiView): void {
  drawGround(ctx);
  drawSupplyNodes(ctx, state);

  // Buildings first, then units on top.
  const ents = [...state.entities.values()];
  ents.sort((a, b) => (a.kind === b.kind ? a.y - b.y : a.kind === "building" ? -1 : 1));
  for (const e of ents) {
    if (e.kind === "building") drawBuilding(ctx, e, state);
  }
  for (const e of ents) {
    if (e.kind === "unit") drawUnit(ctx, e, state);
  }

  drawProjectiles(ctx, state);
  drawParticles(ctx, state);
  drawPlacementGhost(ctx, ui);
  drawDragBox(ctx, ui);

  if (state.activeEvent) drawTyphoon(ctx, state);
}

function drawGround(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

  // night-market street: a warm diagonal band of stall lights
  ctx.save();
  ctx.strokeStyle = "rgba(255,212,0,0.06)";
  ctx.lineWidth = 2;
  for (let i = -WORLD.h; i < WORLD.w; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + WORLD.h, WORLD.h);
    ctx.stroke();
  }
  // central street strip
  ctx.fillStyle = "rgba(77,46,115,0.25)";
  ctx.beginPath();
  ctx.moveTo(120, WORLD.h);
  ctx.lineTo(360, 0);
  ctx.lineTo(WORLD.w, 80);
  ctx.lineTo(WORLD.w, WORLD.h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSupplyNodes(ctx: CanvasRenderingContext2D, state: GameState): void {
  for (const n of state.supplyNodes) {
    const frac = n.max > 0 ? n.remaining / n.max : 0;
    ctx.save();
    ctx.globalAlpha = 0.35 + frac * 0.45;
    ctx.fillStyle = COLORS.success;
    ctx.beginPath();
    ctx.arc(n.x, n.y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.font = "20px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🥬", n.x, n.y);

    // remaining label
    if (n.remaining > 0) {
      ctx.font = "11px var(--font-mono), monospace";
      ctx.fillStyle = COLORS.text2;
      ctx.fillText(String(Math.ceil(n.remaining)), n.x, n.y + 32);
    } else {
      ctx.font = "10px monospace";
      ctx.fillStyle = COLORS.text2;
      ctx.fillText("空 empty", n.x, n.y + 32);
    }
  }
}

function emoji(e: Entity): string {
  return LABELS[e.type]?.icon ?? "❓";
}

function drawBuilding(ctx: CanvasRenderingContext2D, e: Entity, state: GameState): void {
  const selected = state.selection.has(e.id);
  const r = e.radius;
  ctx.save();
  if (!e.buildable) ctx.globalAlpha = 0.45;

  // base plate
  ctx.fillStyle = COLORS.surface2;
  ctx.strokeStyle = factionColor(e.owner);
  ctx.lineWidth = 3;
  roundRect(ctx, e.x - r, e.y - r, r * 2, r * 2, 8);
  ctx.fill();
  ctx.stroke();

  if (e.hitFlash) {
    ctx.fillStyle = "rgba(255,77,77,0.4)";
    roundRect(ctx, e.x - r, e.y - r, r * 2, r * 2, 8);
    ctx.fill();
  }

  ctx.globalAlpha = e.buildable ? 1 : 0.7;
  ctx.font = `${Math.round(r * 1.4)}px system-ui`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji(e), e.x, e.y);
  ctx.restore();

  if (selected) drawSelectionRing(ctx, e.x, e.y, r + 6);
  if (!e.buildable) drawProgressBar(ctx, e.x, e.y + r + 8, r * 2, e.buildProgress ?? 0, COLORS.secondary);
  else if (e.hp < e.maxHp) drawHealthBar(ctx, e);

  // training progress
  if (e.buildable && e.trainQueue && e.trainQueue.length > 0) {
    drawProgressBar(
      ctx,
      e.x,
      e.y - r - 10,
      r * 2,
      (e.trainProgress ?? 0) / 4000,
      COLORS.accent,
    );
  }
}

function drawUnit(ctx: CanvasRenderingContext2D, e: Entity, state: GameState): void {
  const selected = state.selection.has(e.id);
  const r = e.radius;
  ctx.save();

  ctx.fillStyle = factionColor(e.owner);
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
  ctx.fill();

  if (e.hitFlash) {
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.beginPath();
    ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  ctx.font = `${Math.round(r * 1.5)}px system-ui`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji(e), e.x, e.y);
  ctx.restore();

  // carry indicator
  if ((e.carry ?? 0) > 0) {
    ctx.font = "11px system-ui";
    ctx.fillText("🥬", e.x + r, e.y - r);
  }

  if (selected) drawSelectionRing(ctx, e.x, e.y, r + 4);
  if (e.hp < e.maxHp) drawHealthBar(ctx, e);
}

function drawSelectionRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  ctx.strokeStyle = COLORS.secondary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHealthBar(ctx: CanvasRenderingContext2D, e: Entity): void {
  const w = Math.max(22, e.radius * 2);
  const frac = Math.max(0, e.hp / e.maxHp);
  const x = e.x - w / 2;
  const y = e.y - e.radius - 8;
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(x, y, w, 4);
  ctx.fillStyle = lerpHealthColor(frac);
  ctx.fillRect(x, y, w * frac, 4);
}

function drawProgressBar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  frac: number,
  color: string,
): void {
  const x = cx - w / 2;
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(x, y, w, 4);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), 4);
}

function drawProjectiles(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.fillStyle = COLORS.accent;
  for (const p of state.projectiles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, state: GameState): void {
  for (const pt of state.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.font = "18px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pt.text ?? "•", pt.x, pt.y);
    ctx.restore();
  }
}

function drawPlacementGhost(ctx: CanvasRenderingContext2D, ui: UiView): void {
  if (!ui.placing || !ui.ghost) return;
  const r = 24;
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = ui.ghost.valid ? COLORS.success : COLORS.error;
  roundRect(ctx, ui.ghost.x - r, ui.ghost.y - r, r * 2, r * 2, 8);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.font = "26px system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(LABELS[ui.placing]?.icon ?? "🏗️", ui.ghost.x, ui.ghost.y);
  ctx.restore();
}

function drawDragBox(ctx: CanvasRenderingContext2D, ui: UiView): void {
  if (!ui.dragBox) return;
  const { x0, y0, x1, y1 } = ui.dragBox;
  ctx.save();
  ctx.strokeStyle = COLORS.secondary;
  ctx.fillStyle = "rgba(0,229,255,0.12)";
  ctx.lineWidth = 1.5;
  const x = Math.min(x0, x1);
  const y = Math.min(y0, y1);
  const w = Math.abs(x1 - x0);
  const h = Math.abs(y1 - y0);
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function drawTyphoon(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.save();
  ctx.fillStyle = "rgba(0,80,160,0.18)";
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  // rain streaks based on time
  const t = state.elapsedMs / 40;
  ctx.strokeStyle = "rgba(180,220,255,0.25)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 80; i++) {
    const x = (i * 167 + t * 4) % WORLD.w;
    const y = (i * 91 + t * 9) % WORLD.h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 14);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

registerRenderer(render);

export { render };
