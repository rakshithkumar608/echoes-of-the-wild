import {
  ArcRotateCamera,
  type ISceneLoaderProgressEvent,
  Observer,
  Scene,
  Vector3,
} from "@babylonjs/core";
import type { GameSettings, ScreenMode } from "../../state/gameStore";
import { createAtmosphere, type AtmosphereRig } from "../world/atmosphere";
import { createLandmarks, type LandmarksRig } from "../world/landmarks";
import { createVerdantTerrain, sampleTerrainHeight } from "../world/terrain";
import {
  createVegetation,
  loadPineAssetContainer,
  type VegetationRig,
} from "../world/vegetation";
import {
  VERDANT_REACH_CONFIG,
  type VerdantReachConfig,
} from "../world/worldConfig";

export interface WorldLoadingCallbacks {
  readonly onProgress?: (progress: number, label: string) => void;
  readonly onError?: (errorMessage: string) => void;
}

interface CameraPose {
  readonly alpha: number;
  readonly beta: number;
  readonly radius: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetZ: number;
}

/**
 * Region 01: Verdant Reach — 3D environment scene.
 * Supports both cinematic Title Screen framing (with gentle parallax & Echo spores)
 * and interactive Playing mode (developer orbit camera with terrain clearance).
 */
export class WorldScene {
  private readonly scene: Scene;
  private readonly config: VerdantReachConfig;
  private readonly camera: ArcRotateCamera;
  private readonly atmosphere: AtmosphereRig;
  private readonly vegetation: VegetationRig;
  private readonly landmarks: LandmarksRig;
  private readonly titlePose: CameraPose;
  private readonly playPose: CameraPose;

  private beforeRenderObserver: Observer<Scene> | null = null;
  private elapsedSeconds = 0;
  private mode: ScreenMode = "title";
  private isTransitioning = false;
  private parallaxEnabled = true;
  private targetParallaxX = 0;
  private targetParallaxY = 0;
  private smoothParallaxX = 0;
  private smoothParallaxY = 0;
  private loadingCallbacks: WorldLoadingCallbacks | undefined;
  private isDisposed = false;

  constructor(
    scene: Scene,
    config: VerdantReachConfig = VERDANT_REACH_CONFIG,
    initialMode: ScreenMode = "title",
    loadingCallbacks?: WorldLoadingCallbacks
  ) {
    this.scene = scene;
    this.config = config;
    this.mode = initialMode;
    this.loadingCallbacks = loadingCallbacks;

    this.loadingCallbacks?.onProgress?.(
      0.08,
      "Shaping Verdant Reach terrain & sky..."
    );

    this.atmosphere = createAtmosphere(this.scene, this.config.atmosphere);
    createVerdantTerrain(this.scene, this.config.terrain);
    this.vegetation = createVegetation(
      this.scene,
      this.config.terrain,
      this.config.vegetation,
      this.atmosphere.shadowGenerator
    );
    this.landmarks = createLandmarks(
      this.scene,
      this.config.terrain,
      this.atmosphere.shadowGenerator
    );

    this.loadingCallbacks?.onProgress?.(
      0.16,
      "Aligning Resonance Tower & clearing ruins..."
    );

    const camCfg = this.config.camera;
    const playGroundY = sampleTerrainHeight(0, 0, this.config.terrain);
    this.playPose = {
      alpha: camCfg.initialAlpha,
      beta: camCfg.initialBeta,
      radius: camCfg.initialRadius,
      targetX: 0,
      targetY: playGroundY + camCfg.targetHeightOffset,
      targetZ: 0,
    };

    // Title pose frames left dark-green backdrop for logo/menu, center-left overlook
    // & explorer anchor, right foreground rune monument, and upper-right Resonance Tower.
    this.titlePose = {
      alpha: -Math.PI * 0.521,
      beta: Math.PI * 0.518,
      radius: 25.6,
      targetX: -3.8,
      targetY: 6.2,
      targetZ: 12.0,
    };

    this.camera = this.createDeveloperCamera(
      initialMode === "title" ? this.titlePose : this.playPose
    );
    this.scene.activeCamera = this.camera;
    this.applyModeLimits(initialMode);

    this.beforeRenderObserver = this.scene.onBeforeRenderObservable.add(() => {
      const dtSec = Math.min(this.scene.getEngine().getDeltaTime() * 0.001, 0.1);
      this.elapsedSeconds += dtSec;
      this.landmarks.update(this.elapsedSeconds);
      this.updateCameraFrame(dtSec);
      this.enforceCameraGroundClearance();
    });

    void this.loadEnvironmentAssets();
  }

  private async loadEnvironmentAssets(): Promise<void> {
    try {
      this.loadingCallbacks?.onProgress?.(
        0.18,
        "Loading Coastal Pine model (environment_tree_pine_01.glb)..."
      );

      const container = await loadPineAssetContainer(
        this.scene,
        (ev: ISceneLoaderProgressEvent) => {
          if (this.isDisposed) return;
          if (ev.lengthComputable && ev.total > 0) {
            const fraction = Math.max(0, Math.min(1, ev.loaded / ev.total));
            const scaled = 0.18 + fraction * 0.66;
            this.loadingCallbacks?.onProgress?.(
              scaled,
              "Loading Coastal Pine model (environment_tree_pine_01.glb)..."
            );
          }
        }
      );

      if (this.isDisposed) {
        container.dispose();
        return;
      }

      this.loadingCallbacks?.onProgress?.(
        0.88,
        "Instancing Verdant Reach forest canopy..."
      );
      this.vegetation.applyPineGlb(container, this.atmosphere.shadowGenerator);

      this.loadingCallbacks?.onProgress?.(
        0.94,
        "Compiling WebGL shaders & static shadows..."
      );
      await this.scene.whenReadyAsync();

      if (!this.isDisposed) {
        this.loadingCallbacks?.onProgress?.(1, "Verdant Reach ready");
      }
    } catch (error) {
      if (this.isDisposed) return;
      const reason =
        error instanceof Error ? error.message : "Unknown asset loading error";
      this.loadingCallbacks?.onError?.(
        `Failed to load asset environment_tree_pine_01.glb: ${reason}`
      );
    }
  }

  retryLoadEnvironmentAssets(callbacks?: WorldLoadingCallbacks): void {
    if (this.isDisposed) return;
    if (callbacks) {
      this.loadingCallbacks = callbacks;
    }
    void this.loadEnvironmentAssets();
  }

  getCamera(): ArcRotateCamera {
    return this.camera;
  }

  getVegetationStats(): { prototypeCount: number; totalInstances: number } {
    return {
      prototypeCount: this.vegetation.prototypes.length,
      totalInstances: this.vegetation.totalInstances,
    };
  }

  setMode(nextMode: ScreenMode, instant = false): void {
    if (this.isDisposed || this.mode === nextMode) return;
    this.mode = nextMode;
    this.applyModeLimits(nextMode);

    if (instant) {
      const pose = nextMode === "title" ? this.titlePose : this.playPose;
      this.camera.alpha = pose.alpha;
      this.camera.beta = pose.beta;
      this.camera.radius = pose.radius;
      this.camera.target.set(pose.targetX, pose.targetY, pose.targetZ);
      this.isTransitioning = false;
    } else {
      this.isTransitioning = true;
    }
  }

  setPointerParallax(normalizedX: number, normalizedY: number): void {
    this.targetParallaxX = Math.max(-1, Math.min(1, normalizedX));
    this.targetParallaxY = Math.max(-1, Math.min(1, normalizedY));
  }

  applySettings(settings: GameSettings): void {
    if (this.isDisposed) return;
    this.scene.fogDensity = settings.fogDensity;
    this.atmosphere.setEchoSporesEnabled(settings.atmosphericEffects);
    this.parallaxEnabled = settings.cameraParallax;
    if (!this.parallaxEnabled) {
      this.targetParallaxX = 0;
      this.targetParallaxY = 0;
    }
  }

  private applyModeLimits(mode: ScreenMode): void {
    const camCfg = this.config.camera;
    if (mode !== "playing") {
      this.camera.detachControl();
      this.camera.upperBetaLimit = Math.PI * 0.54;
      this.camera.lowerBetaLimit = 0.2;
      this.camera.inertialAlphaOffset = 0;
      this.camera.inertialBetaOffset = 0;
      this.camera.inertialRadiusOffset = 0;
      this.camera.inertialPanningX = 0;
      this.camera.inertialPanningY = 0;
    } else {
      this.camera.lowerBetaLimit = camCfg.minBeta;
      this.camera.upperBetaLimit = camCfg.maxBeta;
      this.camera.attachControl(false);
    }
  }

  private createDeveloperCamera(initialPose: CameraPose): ArcRotateCamera {
    const camCfg = this.config.camera;
    const target = new Vector3(
      initialPose.targetX,
      initialPose.targetY,
      initialPose.targetZ
    );

    const camera = new ArcRotateCamera(
      "verdantDevOrbitCamera",
      initialPose.alpha,
      initialPose.beta,
      initialPose.radius,
      target,
      this.scene
    );

    camera.lowerRadiusLimit = camCfg.minRadius;
    camera.upperRadiusLimit = camCfg.maxRadius;
    camera.lowerBetaLimit = camCfg.minBeta;
    camera.upperBetaLimit = camCfg.maxBeta;
    camera.minZ = 0.25;
    camera.maxZ = 480;
    camera.wheelPrecision = camCfg.wheelPrecision;
    camera.panningSensibility = camCfg.panningSensibility;
    camera.inertia = 0.85;
    camera.panningInertia = 0.8;

    return camera;
  }

  private updateCameraFrame(dtSec: number): void {
    const alphaBlend = 1 - Math.exp(-3.5 * dtSec);

    if (this.mode === "title") {
      const pBlend = 1 - Math.exp(-4.0 * dtSec);
      const pxTarget = this.parallaxEnabled ? this.targetParallaxX : 0;
      const pyTarget = this.parallaxEnabled ? this.targetParallaxY : 0;
      this.smoothParallaxX += (pxTarget - this.smoothParallaxX) * pBlend;
      this.smoothParallaxY += (pyTarget - this.smoothParallaxY) * pBlend;

      const idleDrift = Math.sin(this.elapsedSeconds * 0.28) * 0.012;
      const idleBob = Math.sin(this.elapsedSeconds * 0.42) * 0.005;

      const goalAlpha =
        this.titlePose.alpha + idleDrift + this.smoothParallaxX * 0.025;
      const goalBeta =
        this.titlePose.beta + idleBob + this.smoothParallaxY * 0.015;

      this.camera.alpha += (goalAlpha - this.camera.alpha) * alphaBlend;
      this.camera.beta += (goalBeta - this.camera.beta) * alphaBlend;
      this.camera.radius +=
        (this.titlePose.radius - this.camera.radius) * alphaBlend;

      const t = this.camera.target;
      t.x += (this.titlePose.targetX - t.x) * alphaBlend;
      t.y += (this.titlePose.targetY - t.y) * alphaBlend;
      t.z += (this.titlePose.targetZ - t.z) * alphaBlend;
      return;
    }

    if (this.isTransitioning) {
      const p = this.playPose;
      this.camera.alpha += (p.alpha - this.camera.alpha) * alphaBlend;
      this.camera.beta += (p.beta - this.camera.beta) * alphaBlend;
      this.camera.radius += (p.radius - this.camera.radius) * alphaBlend;

      const t = this.camera.target;
      t.x += (p.targetX - t.x) * alphaBlend;
      t.y += (p.targetY - t.y) * alphaBlend;
      t.z += (p.targetZ - t.z) * alphaBlend;

      const remaining =
        Math.abs(p.alpha - this.camera.alpha) +
        Math.abs(p.beta - this.camera.beta) +
        Math.abs(p.radius - this.camera.radius) +
        Math.abs(p.targetX - t.x) +
        Math.abs(p.targetY - t.y) +
        Math.abs(p.targetZ - t.z);

      if (remaining < 0.05) {
        this.isTransitioning = false;
      }
    }
  }

  /**
   * Prevents orbit or pan from pushing the camera below undulating terrain.
   * Uses scalar math only to avoid per-frame allocations inside the render loop.
   */
  private enforceCameraGroundClearance(): void {
    const camCfg = this.config.camera;
    const target = this.camera.target;

    if (this.mode === "playing" && !this.isTransitioning) {
      const maxPan = camCfg.maxPanDistance;
      if (target.x < -maxPan) target.x = -maxPan;
      else if (target.x > maxPan) target.x = maxPan;
      if (target.z < -maxPan) target.z = -maxPan;
      else if (target.z > maxPan) target.z = maxPan;

      const targetGroundY = sampleTerrainHeight(
        target.x,
        target.z,
        this.config.terrain
      );
      const minTargetY = targetGroundY + 1.0;
      if (target.y < minTargetY) {
        target.y = minTargetY;
      }
    }

    const pos = this.camera.position;
    const groundY = sampleTerrainHeight(pos.x, pos.z, this.config.terrain);
    const minCameraY = groundY + camCfg.minGroundClearance;

    if (pos.y < minCameraY) {
      const safeRadius = Math.max(0.01, this.camera.radius);
      const requiredCosBeta = (minCameraY - target.y) / safeRadius;

      if (requiredCosBeta >= 1) {
        target.y = minCameraY - safeRadius * Math.cos(this.camera.beta);
      } else {
        const clampedCos = Math.max(-1, Math.min(1, requiredCosBeta));
        const maxSafeBeta = Math.acos(clampedCos);
        if (this.camera.beta > maxSafeBeta) {
          this.camera.beta = maxSafeBeta;
          if (this.camera.inertialBetaOffset > 0) {
            this.camera.inertialBetaOffset = 0;
          }
        }
      }
    }
  }

  dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;

    if (this.beforeRenderObserver) {
      this.scene.onBeforeRenderObservable.remove(this.beforeRenderObserver);
      this.beforeRenderObserver = null;
    }

    this.atmosphere.dispose();
    this.vegetation.dispose();
    this.camera.detachControl();
  }
}

export function createWorldScene(scene: Scene): WorldScene {
  return new WorldScene(scene);
}
