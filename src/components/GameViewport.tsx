import { useEffect, useRef } from "react";
import { GameEngine } from "../game/core/GameEngine";
import { useGameStore } from "../state/gameStore";

export default function GameViewport() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const screenMode = useGameStore((s) => s.screenMode);
  const settings = useGameStore((s) => s.settings);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initialState = useGameStore.getState();
    const game = new GameEngine(canvas, initialState.screenMode);
    game.getWorldScene().applySettings(initialState.settings);
    engineRef.current = game;

    return () => {
      engineRef.current = null;
      game.dispose();
    };
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    const world = engine?.getWorldScene();
    if (!engine || !world) return;

    engine.setPaused(screenMode === "title");

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    world.setMode(screenMode, prefersReducedMotion);
  }, [screenMode]);

  useEffect(() => {
    engineRef.current?.getWorldScene().applySettings(settings);
  }, [settings]);

  useEffect(() => {
    if (screenMode !== "title") return;

    const handlePointerMove = (event: PointerEvent) => {
      const world = engineRef.current?.getWorldScene();
      if (!world || window.innerWidth <= 0 || window.innerHeight <= 0) return;

      const nx = (event.clientX / window.innerWidth) * 2 - 1;
      const ny = (event.clientY / window.innerHeight) * 2 - 1;
      world.setPointerParallax(nx, ny);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, [screenMode]);

  return (
    <div className="game-viewport">
      <canvas
        ref={canvasRef}
        className="game-canvas"
        aria-label="Echoes of the Wild 3D environment viewport"
      />
    </div>
  );
}
