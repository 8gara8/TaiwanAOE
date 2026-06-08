// Pointer/keyboard → world commands. Maps CSS pixels to the 1280×720 internal
// space (the canvas element keeps a 16:9 aspect, so scaling is uniform).

import type { Game } from "./Game";
import { WORLD } from "./config";

const DRAG_THRESHOLD = 6;

export function attachInput(game: Game, canvas: HTMLCanvasElement): () => void {
  let dragging = false;
  let downX = 0;
  let downY = 0;

  const toWorld = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * WORLD.w;
    const y = ((clientY - rect.top) / rect.height) * WORLD.h;
    return {
      x: Math.max(0, Math.min(WORLD.w, x)),
      y: Math.max(0, Math.min(WORLD.h, y)),
    };
  };

  const onMouseDown = (e: MouseEvent) => {
    if (e.button !== 0) return;
    game.audio.resume();
    const { x, y } = toWorld(e.clientX, e.clientY);
    downX = x;
    downY = y;
    if (game.state.placing) return; // placement handled on mouseup
    dragging = true;
    game.dragBox = { x0: x, y0: y, x1: x, y1: y };
  };

  const onMouseMove = (e: MouseEvent) => {
    const { x, y } = toWorld(e.clientX, e.clientY);
    game.pointerWorld = { x, y };
    if (dragging && game.dragBox) {
      game.dragBox.x1 = x;
      game.dragBox.y1 = y;
    }
  };

  const onMouseUp = (e: MouseEvent) => {
    if (e.button !== 0) return;
    const { x, y } = toWorld(e.clientX, e.clientY);

    if (game.state.placing) {
      game.placeAt(x, y);
      return;
    }

    const moved = Math.hypot(x - downX, y - downY);
    const additive = e.shiftKey;
    if (dragging && moved > DRAG_THRESHOLD) {
      game.selectBox(downX, downY, x, y, additive);
    } else {
      game.selectSingle(x, y, additive);
    }
    dragging = false;
    game.dragBox = null;
  };

  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    const { x, y } = toWorld(e.clientX, e.clientY);
    if (game.state.placing) {
      game.cancelPlacing();
      return;
    }
    game.rightClickAt(x, y);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") game.onKey("Escape");
  };

  const onLeave = () => {
    if (dragging) {
      dragging = false;
      game.dragBox = null;
    }
    game.pointerWorld = null;
  };

  canvas.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("mouseup", onMouseUp);
  canvas.addEventListener("contextmenu", onContextMenu);
  window.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("mouseleave", onLeave);

  return () => {
    canvas.removeEventListener("mousedown", onMouseDown);
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("mouseup", onMouseUp);
    canvas.removeEventListener("contextmenu", onContextMenu);
    window.removeEventListener("keydown", onKeyDown);
    canvas.removeEventListener("mouseleave", onLeave);
  };
}
