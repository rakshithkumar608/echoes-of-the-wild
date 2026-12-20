
import { useEffect, useRef } from "react";
import { GameEngine } from "../game/core/GameEngine";

export default function GameViewport() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const game = new GameEngine(canvas);

    return () => {
      game.dispose();
    };
  }, []);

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
