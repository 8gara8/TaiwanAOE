"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Game } from "@/game/Game";
import "@/game/render"; // side-effect: registers the canvas renderer
import { attachInput } from "@/game/input";
import type { Blessing, EntityType, HudSnapshot } from "@/game/types";
import ResourceBar from "@/components/hud/ResourceBar";
import CommandBar from "@/components/hud/CommandBar";
import BuildMenu from "@/components/hud/BuildMenu";
import Toast, { type ToastItem } from "@/components/hud/Toast";
import StartModal from "@/components/modals/StartModal";
import HowToPlayModal from "@/components/modals/HowToPlayModal";
import EndModal from "@/components/modals/EndModal";

export default function GameShell() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [showBuild, setShowBuild] = useState(false);
  const [showHow, setShowHow] = useState(false);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = new Game(canvas);
    gameRef.current = game;
    setHud(game.getHud());
    setMuted(game.isMuted());

    const unsub = game.subscribe(() => {
      setHud(game.getHud());
      setToasts(game.getToasts());
    });
    const detach = attachInput(game, canvas);

    // kick the render loop so the menu background animates
    game.mount();

    return () => {
      unsub();
      detach();
      game.destroy();
    };
  }, []);

  // Pause the sim whenever the How-to overlay is open mid-match.
  useEffect(() => {
    gameRef.current?.setPaused(showHow);
  }, [showHow]);

  // Keyboard: H toggles how-to.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "h" || e.key === "H") setShowHow((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const start = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    setShowHow(false);
    setShowBuild(false);
    game.start();
    setHud(game.getHud());
  }, []);

  const onTrain = useCallback((t: EntityType) => {
    gameRef.current?.playerTrain(t);
  }, []);

  const onPick = useCallback((t: EntityType) => {
    gameRef.current?.startPlacing(t);
    setShowBuild(false);
  }, []);

  const onBuyBlessing = useCallback((b: Blessing) => {
    gameRef.current?.buyBlessing(b);
  }, []);

  const onToggleMute = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    setMuted(game.toggleMute());
  }, []);

  const onMenu = useCallback(() => {
    setShowHow(false);
    setShowBuild(false);
    gameRef.current?.goToMenu();
    setHud(gameRef.current?.getHud() ?? null);
  }, []);

  const status = hud?.status ?? "menu";

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-bg">
      <div
        className="relative shadow-2xl"
        style={{
          width: "min(100vw, calc(100vh * 16 / 9))",
          aspectRatio: "16 / 9",
        }}
      >
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          className="h-full w-full rounded-none"
        />

        {status === "playing" && hud && (
          <>
            <ResourceBar
              hud={hud}
              muted={muted}
              onToggleMute={onToggleMute}
              onMenu={() => setShowHow(true)}
            />
            <CommandBar
              hud={hud}
              onTrain={onTrain}
              onOpenBuild={() => setShowBuild(true)}
              onBuyBlessing={onBuyBlessing}
            />
            <BuildMenu
              hud={hud}
              open={showBuild}
              onPick={onPick}
              onClose={() => setShowBuild(false)}
            />
            <Toast toasts={toasts} />
          </>
        )}

        {status === "menu" && (
          <StartModal onStart={start} onHowTo={() => setShowHow(true)} />
        )}

        {showHow && <HowToPlayModal onClose={() => setShowHow(false)} />}

        {(status === "won" || status === "lost") && hud && (
          <EndModal
            status={status}
            elapsedMs={hud.elapsedMs}
            bestMs={hud.bestMs}
            onAgain={start}
            onMenu={onMenu}
          />
        )}
      </div>
    </div>
  );
}
