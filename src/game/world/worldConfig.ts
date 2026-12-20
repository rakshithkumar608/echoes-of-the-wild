import { Color3, Color4, Vector3 } from "@babylonjs/core";

export interface TerrainConfig {
  readonly size: number;
  readonly subdivisions: number;
  readonly clearingRadius: number;
  readonly towerPosition: { readonly x: number; readonly z: number };
  readonly towerTerraceRadius: number;
}

export interface AtmosphereConfig {
  readonly clearColor: Color4;
  readonly fogColor: Color3;
  readonly fogDensity: number;
  readonly skyZenithColor: Color3;
  readonly skyMidColor: Color3;
  readonly skyHorizonColor: Color3;
  readonly sunDirection: Vector3;
  readonly sunColor: Color3;
  readonly sunIntensity: number;
  readonly hemiSkyColor: Color3;
  readonly hemiGroundColor: Color3;
  readonly hemiIntensity: number;
}

export interface CameraConfig {
  readonly initialAlpha: number;
  readonly initialBeta: number;
  readonly initialRadius: number;
  readonly minRadius: number;
  readonly maxRadius: number;
  readonly minBeta: number;
  readonly maxBeta: number;
  readonly minGroundClearance: number;
  readonly maxPanDistance: number;
  readonly targetHeightOffset: number;
  readonly wheelPrecision: number;
  readonly panningSensibility: number;
}

export interface VegetationConfig {
  readonly seed: number;
  readonly pineCount: number;
  readonly broadleafCount: number;
  readonly saplingCount: number;
  readonly boulderCount: number;
  readonly fernCount: number;
  readonly clearingExclusionRadius: number;
  readonly towerExclusionRadius: number;
  readonly sightlineHalfWidth: number;
}

export interface VerdantReachConfig {
  readonly terrain: TerrainConfig;
  readonly atmosphere: AtmosphereConfig;
  readonly camera: CameraConfig;
  readonly vegetation: VegetationConfig;
}

/**
 * Central configuration for Region 01: Verdant Reach (greybox prototype).
 */
export const VERDANT_REACH_CONFIG: VerdantReachConfig = {
  terrain: {
    size: 180,
    subdivisions: 128,
    clearingRadius: 19,
    towerPosition: { x: 14, z: 62 },
    towerTerraceRadius: 10,
  },
  atmosphere: {
    clearColor: new Color4(0.68, 0.81, 0.82, 1),
    fogColor: new Color3(0.71, 0.82, 0.81),
    fogDensity: 0.0068,
    skyZenithColor: new Color3(0.24, 0.46, 0.63),
    skyMidColor: new Color3(0.49, 0.70, 0.79),
    skyHorizonColor: new Color3(0.77, 0.86, 0.84),
    sunDirection: new Vector3(-0.46, -0.68, -0.57).normalize(),
    sunColor: new Color3(1.0, 0.93, 0.79),
    sunIntensity: 1.3,
    hemiSkyColor: new Color3(0.75, 0.86, 0.92),
    hemiGroundColor: new Color3(0.18, 0.24, 0.20),
    hemiIntensity: 0.62,
  },
  camera: {
    // Positioned in the clearing looking across the waystones toward the Resonance Tower
    initialAlpha: -Math.PI * 0.57,
    initialBeta: Math.PI * 0.47,
    initialRadius: 21,
    minRadius: 6,
    maxRadius: 68,
    minBeta: 0.2,
    maxBeta: Math.PI * 0.485,
    minGroundClearance: 1.6,
    maxPanDistance: 52,
    targetHeightOffset: 6.2,
    wheelPrecision: 14,
    panningSensibility: 380,
  },
  vegetation: {
    seed: 20260403,
    pineCount: 145,
    broadleafCount: 95,
    saplingCount: 150,
    boulderCount: 75,
    fernCount: 240,
    clearingExclusionRadius: 17.5,
    towerExclusionRadius: 11.5,
    sightlineHalfWidth: 5.5,
  },
};
