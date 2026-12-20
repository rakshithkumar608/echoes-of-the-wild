import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  VertexBuffer,
  VertexData,
} from "@babylonjs/core";
import type { TerrainConfig } from "./worldConfig";

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Signed distance from point (x, z) to the gentle S-curved path running
 * from the central clearing toward the Resonance Tower terrace.
 */
export function sampleTrailDistance(
  x: number,
  z: number,
  config: TerrainConfig
): number {
  const startX = 0;
  const startZ = 4;
  const endX = config.towerPosition.x;
  const endZ = config.towerPosition.z - 8;

  const dx = endX - startX;
  const dz = endZ - startZ;
  const lengthSq = dx * dx + dz * dz;
  const proj = clamp01(((x - startX) * dx + (z - startZ) * dz) / lengthSq);

  const curveOffset = Math.sin(proj * Math.PI * 2) * 3.2;
  const cx = startX + dx * proj + curveOffset;
  const cz = startZ + dz * proj;

  const dist = Math.hypot(x - cx, z - cz);
  // Fade the trail out smoothly past the ends
  const endFade = proj <= 0 || proj >= 1 ? 6 : 0;
  return dist + endFade;
}

/**
 * Deterministic terrain height sampler (meters) for Verdant Reach.
 * Shared across terrain mesh generation, prop placement, and camera ground-clearance clamping.
 */
export function sampleTerrainHeight(
  x: number,
  z: number,
  config: TerrainConfig
): number {
  const distFromCenter = Math.hypot(x, z);

  // Multi-octave gentle island undulation
  const broadHills =
    Math.sin(x * 0.045 + 0.4) * Math.cos(z * 0.042 - 0.3) * 2.8 +
    Math.sin((x + z) * 0.028) * 1.9;
  const mediumRolls =
    Math.sin(x * 0.11 - 1.1) * Math.sin(z * 0.12 + 0.7) * 0.85 +
    Math.cos((x - z) * 0.09) * 0.65;
  const microDetail =
    Math.sin(x * 0.27 + z * 0.19) * 0.16 + Math.cos(z * 0.31 - x * 0.17) * 0.12;

  const naturalHeight = broadHills + mediumRolls + microDetail;

  // Keep the central clearing gently bowled and walkable
  const clearingBlend = smoothstep(
    config.clearingRadius * 0.65,
    config.clearingRadius + 15,
    distFromCenter
  );
  const clearingMicro = Math.sin(x * 0.16) * Math.cos(z * 0.15) * 0.12;
  let height = lerp(clearingMicro, naturalHeight, clearingBlend);

  // Natural perimeter ridge rising toward the edges of the 180m x 180m island
  const rimFactor = smoothstep(52, config.size * 0.5, distFromCenter);
  height += rimFactor * rimFactor * 7.5;

  // Elevated bluff & level stone terrace for the Resonance Tower
  const towerDist = Math.hypot(
    x - config.towerPosition.x,
    z - config.towerPosition.z
  );
  const bluffFactor = 1 - smoothstep(10, 34, towerDist);
  const terraceFlatten = 1 - smoothstep(7, config.towerTerraceRadius + 4, towerDist);
  const targetTerraceHeight = 4.6;
  height += bluffFactor * 2.8;
  height = lerp(height, targetTerraceHeight, terraceFlatten);

  // Subtle depression along the mossy approach trail
  const trailDist = sampleTrailDistance(x, z, config);
  const trailFactor = 1 - smoothstep(1.2, 4.2, trailDist);
  height -= trailFactor * 0.22 * (1 - terraceFlatten);

  return height;
}

/**
 * Estimates terrain surface slope [0..1+] via central differences.
 */
function sampleTerrainSlope(x: number, z: number, config: TerrainConfig): number {
  const eps = 1.0;
  const hx0 = sampleTerrainHeight(x - eps, z, config);
  const hx1 = sampleTerrainHeight(x + eps, z, config);
  const hz0 = sampleTerrainHeight(x, z - eps, config);
  const hz1 = sampleTerrainHeight(x, z + eps, config);
  const dx = (hx1 - hx0) / (2 * eps);
  const dz = (hz1 - hz0) / (2 * eps);
  return Math.hypot(dx, dz);
}

/**
 * Builds the 180m x 180m Verdant Reach ground mesh with vertex colors
 * blending clearing meadow, mossy forest floor, dirt/stone trail, and rocky ridges.
 */
export function createVerdantTerrain(
  scene: Scene,
  config: TerrainConfig
): { mesh: Mesh; material: StandardMaterial } {
  const ground = MeshBuilder.CreateGround(
    "verdantReachTerrain",
    {
      width: config.size,
      height: config.size,
      subdivisions: config.subdivisions,
      updatable: false,
    },
    scene
  );

  const positions = ground.getVerticesData(VertexBuffer.PositionKind);
  const indices = ground.getIndices();

  if (!positions || !indices) {
    throw new Error("Failed to read generated ground vertex buffers.");
  }

  const vertexCount = positions.length / 3;
  const colors = new Float32Array(vertexCount * 4);
  const normals = new Float32Array(positions.length);

  // Palette constants (linear-friendly stylized muted tones)
  const meadowR = 0.24;
  const meadowG = 0.41;
  const meadowB = 0.19;

  const forestR = 0.14;
  const forestG = 0.27;
  const forestB = 0.14;

  const trailR = 0.34;
  const trailG = 0.31;
  const trailB = 0.23;

  const rockR = 0.32;
  const rockG = 0.36;
  const rockB = 0.37;

  for (let i = 0; i < vertexCount; i++) {
    const px = positions[i * 3];
    const pz = positions[i * 3 + 2];
    const py = sampleTerrainHeight(px, pz, config);
    positions[i * 3 + 1] = py;

    const distFromCenter = Math.hypot(px, pz);
    const slope = sampleTerrainSlope(px, pz, config);
    const trailDist = sampleTrailDistance(px, pz, config);
    const towerDist = Math.hypot(
      px - config.towerPosition.x,
      pz - config.towerPosition.z
    );

    // Subtle organic variation across the ground
    const patchNoise =
      (Math.sin(px * 0.14 + pz * 0.09) * 0.5 + 0.5) * 0.12 - 0.06;

    const forestFactor = smoothstep(
      config.clearingRadius * 0.72,
      config.clearingRadius + 10,
      distFromCenter
    );
    const trailFactor = (1 - smoothstep(1.4, 4.0, trailDist)) * 0.85;
    const rockFactor = Math.max(
      smoothstep(0.32, 0.72, slope),
      (1 - smoothstep(7.5, 11.5, towerDist)) * 0.55
    );

    let r = lerp(meadowR, forestR, forestFactor);
    let g = lerp(meadowG, forestG, forestFactor);
    let b = lerp(meadowB, forestB, forestFactor);

    r = lerp(r, trailR, trailFactor);
    g = lerp(g, trailG, trailFactor);
    b = lerp(b, trailB, trailFactor);

    r = lerp(r, rockR, rockFactor);
    g = lerp(g, rockG, rockFactor);
    b = lerp(b, rockB, rockFactor);

    colors[i * 4] = clamp01(r + patchNoise * 0.6);
    colors[i * 4 + 1] = clamp01(g + patchNoise);
    colors[i * 4 + 2] = clamp01(b + patchNoise * 0.5);
    colors[i * 4 + 3] = 1.0;
  }

  VertexData.ComputeNormals(positions, indices, normals);

  ground.setVerticesData(VertexBuffer.PositionKind, positions, false);
  ground.setVerticesData(VertexBuffer.NormalKind, normals, false);
  ground.setVerticesData(VertexBuffer.ColorKind, colors, false);

  const material = new StandardMaterial("verdantTerrainMat", scene);
  material.diffuseColor = Color3.White();
  material.specularColor = new Color3(0.04, 0.05, 0.04);
  material.ambientColor = new Color3(0.35, 0.42, 0.36);

  ground.material = material;
  ground.receiveShadows = true;
  ground.isPickable = false;
  ground.freezeWorldMatrix();

  return { mesh: ground, material };
}
