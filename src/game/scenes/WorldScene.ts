import {
  ArcRotateCamera,
  Observer,
  Scene,
  Vector3,
} from "@babylonjs/core";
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

/**
 * Region 01: Verdant Reach — initial 3D greybox environment scene.
 * Separates environment composition (terrain, sky, lighting, instanced forest,
 * distant Resonance Tower, and developer orbit camera) from GameEngine lifecycle.
 */
export class WorldScene {
  private readonly scene: Scene;
  private readonly config: VerdantReachConfig;
  private readonly camera: ArcRotateCamera;
  private readonly atmosphere: AtmosphereRig;
  private readonly vegetation: VegetationRig;
  private readonly landmarks: LandmarksRig;
  private beforeRenderObserver: Observer<Scene> | null = null;
  private elapsedSeconds = 0;
  private isDisposed = false;

  constructor(
    scene: Scene,
    config: VerdantReachConfig = VERDANT_REACH_CONFIG
  ) {
    this.scene = scene;
    this.config = config;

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
    this.camera = this.createDeveloperCamera();
    this.scene.activeCamera = this.camera;

    this.beforeRenderObserver = this.scene.onBeforeRenderObservable.add(() => {
      const dtMs = this.scene.getEngine().getDeltaTime();
      this.elapsedSeconds += Math.min(dtMs * 0.001, 0.1);
      this.landmarks.update(this.elapsedSeconds);
      this.enforceCameraGroundClearance();
    });

    void this.loadEnvironmentAssets();
  }

  private async loadEnvironmentAssets(): Promise<void> {
    try {
      const container = await loadPineAssetContainer(this.scene);
      if (this.isDisposed) {
        container.dispose();
        return;
      }
      this.vegetation.applyPineGlb(container, this.atmosphere.shadowGenerator);
    } catch (error) {
      if (this.isDisposed) return;
      console.warn(
        "Failed to load environment_tree_pine_01.glb; falling back to procedural pine prototype.",
        error
      );
      this.vegetation.applyPineFallback(this.atmosphere.shadowGenerator);
    }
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

  private createDeveloperCamera(): ArcRotateCamera {
    const camCfg = this.config.camera;
    const initialGroundY = sampleTerrainHeight(0, 0, this.config.terrain);
    const target = new Vector3(0, initialGroundY + camCfg.targetHeightOffset, 0);

    const camera = new ArcRotateCamera(
      "verdantDevOrbitCamera",
      camCfg.initialAlpha,
      camCfg.initialBeta,
      camCfg.initialRadius,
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

    camera.attachControl(false);
    return camera;
  }

  /**
   * Prevents orbit or pan from pushing the camera below undulating terrain.
   * Uses scalar math only to avoid per-frame allocations inside the render loop.
   */
  private enforceCameraGroundClearance(): void {
    const camCfg = this.config.camera;
    const target = this.camera.target;

    // Keep panning bounded within the island interior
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

    const pos = this.camera.position;
    const groundY = sampleTerrainHeight(pos.x, pos.z, this.config.terrain);
    const minCameraY = groundY + camCfg.minGroundClearance;

    if (pos.y < minCameraY) {
      const safeRadius = Math.max(0.01, this.camera.radius);
      const requiredCosBeta = (minCameraY - target.y) / safeRadius;

      if (requiredCosBeta >= 1) {
        // Target is too low relative to surrounding hillslope; lift target slightly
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

    this.vegetation.dispose();
    this.camera.detachControl();
  }
}

export function createWorldScene(scene: Scene): WorldScene {
  return new WorldScene(scene);
}
