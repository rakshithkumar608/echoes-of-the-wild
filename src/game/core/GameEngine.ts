import { Engine, Scene } from "@babylonjs/core";
import { WorldScene } from "../scenes/WorldScene";

export class GameEngine {
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly worldScene: WorldScene;
  private readonly resizeHandler: () => void;
  private readonly resizeObserver: ResizeObserver | null;
  private isDisposed = false;

  constructor(canvas: HTMLCanvasElement) {
    // Create the Babylon.js rendering engine.
    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: false,
      stencil: true,
      antialias: true,
    });

    // Create the main game scene and build Region 01: Verdant Reach.
    this.scene = new Scene(this.engine);
    this.worldScene = new WorldScene(this.scene);

    // Keep the rendering canvas responsive to both window and container resizes.
    this.resizeHandler = () => {
      if (!this.isDisposed) {
        this.engine.resize();
      }
    };

    window.addEventListener("resize", this.resizeHandler);

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => {
        this.resizeHandler();
      });
      this.resizeObserver.observe(canvas);
    } else {
      this.resizeObserver = null;
    }

    // Start the rendering loop.
    this.engine.runRenderLoop(() => {
      if (!this.isDisposed) {
        this.scene.render();
      }
    });
  }

  getScene(): Scene {
    return this.scene;
  }

  getEngine(): Engine {
    return this.engine;
  }

  getWorldScene(): WorldScene {
    return this.worldScene;
  }

  dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;

    window.removeEventListener("resize", this.resizeHandler);
    this.resizeObserver?.disconnect();
    this.engine.stopRenderLoop();
    this.worldScene.dispose();
    this.scene.dispose();
    this.engine.dispose();
  }
}
