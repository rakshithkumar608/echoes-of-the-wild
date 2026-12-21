import {
  type AssetContainer,
  Color3,
  type ISceneLoaderProgressEvent,
  LoadAssetContainerAsync,
  Matrix,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Quaternion,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Vector3,
  VertexBuffer,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { PLANNED_ASSET_MANIFEST } from "./assetManifest";
import { sampleTerrainHeight, sampleTrailDistance } from "./terrain";
import type { TerrainConfig, VegetationConfig } from "./worldConfig";

export interface InstanceTransform {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
  readonly tiltX: number;
  readonly tiltZ: number;
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
}

export interface VegetationRig {
  readonly prototypes: readonly Mesh[];
  readonly totalInstances: number;
  readonly pineTransforms: readonly InstanceTransform[];
  readonly applyPineGlb: (container: AssetContainer, shadowGenerator: ShadowGenerator) => void;
  readonly applyPineFallback: (shadowGenerator: ShadowGenerator) => void;
  readonly dispose: () => void;
}

/**
 * Deterministic PRNG (Mulberry32) for repeatable forest composition.
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Writes per-vertex colors onto a mesh with subtle vertical gradient shading
 * so merged multi-part prototypes render with cohesive lighting depth.
 */
function applyVertexGradient(
  mesh: Mesh,
  bottomColor: Color3,
  topColor: Color3,
  jitterAmount: number,
  rng: () => number
): void {
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  if (!positions) return;

  const count = positions.length / 3;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = positions[i * 3 + 1];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanY = Math.max(0.001, maxY - minY);
  const colors = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    const t = (positions[i * 3 + 1] - minY) / spanY;
    const j = (rng() - 0.5) * jitterAmount;
    colors[i * 4] = Math.min(
      1,
      Math.max(0, bottomColor.r + (topColor.r - bottomColor.r) * t + j)
    );
    colors[i * 4 + 1] = Math.min(
      1,
      Math.max(0, bottomColor.g + (topColor.g - bottomColor.g) * t + j)
    );
    colors[i * 4 + 2] = Math.min(
      1,
      Math.max(0, bottomColor.b + (topColor.b - bottomColor.b) * t + j)
    );
    colors[i * 4 + 3] = 1.0;
  }

  mesh.setVerticesData(VertexBuffer.ColorKind, colors, false);
}

/**
 * Fallback procedural pine prototype used only if the GLB fails to load.
 */
function createPineFallbackPrototype(
  scene: Scene,
  material: StandardMaterial,
  rng: () => number
): Mesh {
  const parts: Mesh[] = [];

  const barkDark = new Color3(0.22, 0.16, 0.12);
  const barkWarm = new Color3(0.32, 0.23, 0.17);
  const pineDeep = new Color3(0.11, 0.24, 0.15);
  const pineSunlit = new Color3(0.21, 0.38, 0.21);

  const trunk = MeshBuilder.CreateCylinder(
    "pineTrunkTmp",
    { height: 5.8, diameterTop: 0.28, diameterBottom: 0.62, tessellation: 7 },
    scene
  );
  trunk.position.y = 2.9;
  applyVertexGradient(trunk, barkDark, barkWarm, 0.03, rng);
  parts.push(trunk);

  const tiers = [
    { y: 4.5, h: 3.6, d: 4.3, tiltX: 0.03, tiltZ: -0.02, rotY: 0.2 },
    { y: 6.4, h: 3.5, d: 3.5, tiltX: -0.02, tiltZ: 0.04, rotY: 1.1 },
    { y: 8.2, h: 3.2, d: 2.6, tiltX: 0.02, tiltZ: 0.02, rotY: 2.0 },
    { y: 9.8, h: 2.7, d: 1.65, tiltX: -0.01, tiltZ: -0.02, rotY: 2.8 },
  ];

  for (let i = 0; i < tiers.length; i++) {
    const tier = tiers[i];
    const cone = MeshBuilder.CreateCylinder(
      `pineTierTmp_${i}`,
      {
        height: tier.h,
        diameterTop: 0.08,
        diameterBottom: tier.d,
        tessellation: 7,
      },
      scene
    );
    cone.position.y = tier.y;
    cone.rotation.set(tier.tiltX, tier.rotY, tier.tiltZ);
    applyVertexGradient(cone, pineDeep, pineSunlit, 0.04, rng);
    parts.push(cone);
  }

  const merged = Mesh.MergeMeshes(parts, true, true, undefined, false, false);
  if (!merged) {
    throw new Error("Failed to merge pine prototype mesh.");
  }
  merged.name = "proto_environment_tree_pine_01_fallback";
  merged.material = material;
  merged.isPickable = false;
  merged.receiveShadows = true;
  return merged;
}

/**
 * Prototype 2: Broad ancient island tree with flared trunk and clustered organic crown.
 */
function createBroadleafPrototype(
  scene: Scene,
  material: StandardMaterial,
  rng: () => number
): Mesh {
  const parts: Mesh[] = [];

  const barkDark = new Color3(0.24, 0.19, 0.14);
  const barkLight = new Color3(0.35, 0.27, 0.20);
  const leafShade = new Color3(0.16, 0.30, 0.15);
  const leafSun = new Color3(0.30, 0.48, 0.22);

  const trunk = MeshBuilder.CreateCylinder(
    "broadTrunkTmp",
    { height: 4.8, diameterTop: 0.45, diameterBottom: 0.92, tessellation: 8 },
    scene
  );
  trunk.position.y = 2.4;
  trunk.rotation.z = 0.04;
  applyVertexGradient(trunk, barkDark, barkLight, 0.03, rng);
  parts.push(trunk);

  const lobes = [
    { x: 0.0, y: 5.9, z: 0.0, sx: 4.2, sy: 3.1, sz: 4.0 },
    { x: -1.4, y: 5.1, z: 0.8, sx: 3.0, sy: 2.4, sz: 2.8 },
    { x: 1.5, y: 5.3, z: -0.7, sx: 2.9, sy: 2.5, sz: 3.0 },
    { x: 0.2, y: 7.1, z: 0.3, sx: 2.7, sy: 2.2, sz: 2.6 },
  ];

  for (let i = 0; i < lobes.length; i++) {
    const l = lobes[i];
    const crown = MeshBuilder.CreateIcoSphere(
      `broadCrownTmp_${i}`,
      { radius: 0.5, subdivisions: 1, flat: true },
      scene
    );
    crown.position.set(l.x, l.y, l.z);
    crown.scaling.set(l.sx, l.sy, l.sz);
    crown.rotation.y = i * 0.9;
    applyVertexGradient(crown, leafShade, leafSun, 0.05, rng);
    parts.push(crown);
  }

  const merged = Mesh.MergeMeshes(parts, true, true, undefined, false, false);
  if (!merged) {
    throw new Error("Failed to merge broadleaf prototype mesh.");
  }
  merged.name = "proto_environment_tree_broadleaf_01";
  merged.material = material;
  merged.isPickable = false;
  merged.receiveShadows = true;
  return merged;
}

/**
 * Prototype 3: Slender mid-story cedar/sapling for varied forest silhouettes.
 */
function createSaplingPrototype(
  scene: Scene,
  material: StandardMaterial,
  rng: () => number
): Mesh {
  const parts: Mesh[] = [];

  const trunk = MeshBuilder.CreateCylinder(
    "saplingTrunkTmp",
    { height: 3.2, diameterTop: 0.14, diameterBottom: 0.32, tessellation: 6 },
    scene
  );
  trunk.position.y = 1.6;
  applyVertexGradient(
    trunk,
    new Color3(0.23, 0.17, 0.13),
    new Color3(0.32, 0.24, 0.18),
    0.03,
    rng
  );
  parts.push(trunk);

  const leafLow = new Color3(0.14, 0.28, 0.17);
  const leafHigh = new Color3(0.25, 0.44, 0.24);

  const lowerFoliage = MeshBuilder.CreateCylinder(
    "saplingCone1Tmp",
    { height: 3.0, diameterTop: 0.1, diameterBottom: 2.3, tessellation: 6 },
    scene
  );
  lowerFoliage.position.y = 3.2;
  applyVertexGradient(lowerFoliage, leafLow, leafHigh, 0.04, rng);
  parts.push(lowerFoliage);

  const upperFoliage = MeshBuilder.CreateCylinder(
    "saplingCone2Tmp",
    { height: 2.5, diameterTop: 0.06, diameterBottom: 1.55, tessellation: 6 },
    scene
  );
  upperFoliage.position.y = 4.9;
  upperFoliage.rotation.y = 0.55;
  applyVertexGradient(upperFoliage, leafLow, leafHigh, 0.04, rng);
  parts.push(upperFoliage);

  const merged = Mesh.MergeMeshes(parts, true, true, undefined, false, false);
  if (!merged) {
    throw new Error("Failed to merge sapling prototype mesh.");
  }
  merged.name = "proto_environment_tree_sapling_01";
  merged.material = material;
  merged.isPickable = false;
  merged.receiveShadows = true;
  return merged;
}

/**
 * Prototype 4 (for environment_rock_large_01.glb):
 * Faceted mossy island boulder.
 */
function createBoulderPrototype(
  scene: Scene,
  material: StandardMaterial,
  rng: () => number
): Mesh {
  const rock = MeshBuilder.CreateIcoSphere(
    "proto_environment_rock_large_01",
    { radius: 1.15, subdivisions: 1, flat: true },
    scene
  );
  rock.scaling.set(1.25, 0.78, 1.05);
  rock.bakeCurrentTransformIntoVertices();

  applyVertexGradient(
    rock,
    new Color3(0.28, 0.31, 0.32),
    new Color3(0.36, 0.42, 0.34),
    0.05,
    rng
  );
  rock.material = material;
  rock.isPickable = false;
  rock.receiveShadows = true;
  return rock;
}

/**
 * Prototype 5: Low fern / undergrowth shrub cluster.
 */
function createFernPrototype(
  scene: Scene,
  material: StandardMaterial,
  rng: () => number
): Mesh {
  const parts: Mesh[] = [];
  const frondDark = new Color3(0.14, 0.28, 0.14);
  const frondBright = new Color3(0.27, 0.46, 0.20);

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const frond = MeshBuilder.CreateBox(
      `fernFrondTmp_${i}`,
      { width: 0.38, height: 0.08, depth: 1.15 },
      scene
    );
    frond.position.set(
      Math.sin(angle) * 0.38,
      0.34,
      Math.cos(angle) * 0.38
    );
    frond.rotation.set(-0.48, angle, 0);
    applyVertexGradient(frond, frondDark, frondBright, 0.04, rng);
    parts.push(frond);
  }

  const merged = Mesh.MergeMeshes(parts, true, true, undefined, false, false);
  if (!merged) {
    throw new Error("Failed to merge fern prototype mesh.");
  }
  merged.name = "proto_environment_fern_01";
  merged.material = material;
  merged.isPickable = false;
  merged.receiveShadows = true;
  return merged;
}

interface PlacementPoint {
  x: number;
  z: number;
  radius: number;
}

function isTooClose(
  x: number,
  z: number,
  minSpacing: number,
  placed: readonly PlacementPoint[]
): boolean {
  for (let i = 0; i < placed.length; i++) {
    const p = placed[i];
    const req = minSpacing + p.radius;
    const dx = x - p.x;
    const dz = z - p.z;
    if (dx * dx + dz * dz < req * req) {
      return true;
    }
  }
  return false;
}

function buildThinInstanceMatrices(
  transforms: readonly InstanceTransform[],
  mirrorRootX = false
): Float32Array {
  const buffer = new Float32Array(transforms.length * 16);
  const scale = new Vector3();
  const rot = new Quaternion();
  const pos = new Vector3();
  const mat = new Matrix();

  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    scale.set(t.sx, t.sy, t.sz);
    // When parented under a glTF __root__ node (which applies R_y(pi)*S(1,1,-1) = diag(-1,1,1)),
    // mirroring X on the local instance matrix yields exact world coordinates while preserving
    // negative determinant / face winding expected by glTF material sideOrientation.
    if (mirrorRootX) {
      Quaternion.FromEulerAnglesToRef(t.tiltX, -t.rotY, -t.tiltZ, rot);
      pos.set(-t.x, t.y, t.z);
    } else {
      Quaternion.FromEulerAnglesToRef(t.tiltX, t.rotY, t.tiltZ, rot);
      pos.set(t.x, t.y, t.z);
    }
    Matrix.ComposeToRef(scale, rot, pos, mat);
    mat.copyToArray(buffer, i * 16);
  }

  return buffer;
}

/**
 * Loads the Blender-authored Pine Tree GLB asynchronously for thin-instancing,
 * forwarding real Babylon SceneLoader byte-level progress events.
 */
export async function loadPineAssetContainer(
  scene: Scene,
  onProgress?: (event: ISceneLoaderProgressEvent) => void
): Promise<AssetContainer> {
  return LoadAssetContainerAsync(PLANNED_ASSET_MANIFEST.treePine01.publicPath, scene, {
    onProgress,
  });
}

/**
 * Generates non-grid, clustered forest vegetation and rocks across Verdant Reach
 * using Babylon.js ThinInstances for low draw-call overhead.
 * The primary pine trees are populated once environment_tree_pine_01.glb finishes loading.
 */
export function createVegetation(
  scene: Scene,
  terrainConfig: TerrainConfig,
  vegConfig: VegetationConfig,
  shadowGenerator: ShadowGenerator
): VegetationRig {
  const rng = createSeededRng(vegConfig.seed);

  // Shared matte stylized material for remaining procedural vegetation & boulders
  const foliageMaterial = new StandardMaterial("verdantFoliageMat", scene);
  foliageMaterial.diffuseColor = Color3.White();
  foliageMaterial.specularColor = new Color3(0.05, 0.06, 0.04);
  foliageMaterial.ambientColor = new Color3(0.32, 0.40, 0.34);

  const rockMaterial = new StandardMaterial("verdantRockMat", scene);
  rockMaterial.diffuseColor = Color3.White();
  rockMaterial.specularColor = new Color3(0.09, 0.10, 0.10);
  rockMaterial.ambientColor = new Color3(0.32, 0.35, 0.36);

  const broadleafProto = createBroadleafPrototype(scene, foliageMaterial, rng);
  const saplingProto = createSaplingPrototype(scene, foliageMaterial, rng);
  const boulderProto = createBoulderPrototype(scene, rockMaterial, rng);
  const fernProto = createFernPrototype(scene, foliageMaterial, rng);

  const halfBounds = terrainConfig.size * 0.5 - 6;
  const occupiedTrees: PlacementPoint[] = [];

  const isInTowerSightline = (x: number, z: number): boolean => {
    const trailDist = sampleTrailDistance(x, z, terrainConfig);
    if (trailDist < vegConfig.sightlineHalfWidth) {
      return true;
    }
    if (z > -22 && z < 16 && Math.abs(x + z * 0.12) < 6.5) {
      return true;
    }
    return false;
  };

  const isValidTreeSpot = (x: number, z: number, spacing: number): boolean => {
    const centerDist = Math.hypot(x, z);
    if (centerDist < vegConfig.clearingExclusionRadius) return false;

    const towerDist = Math.hypot(
      x - terrainConfig.towerPosition.x,
      z - terrainConfig.towerPosition.z
    );
    if (towerDist < vegConfig.towerExclusionRadius) return false;

    if (isInTowerSightline(x, z)) return false;

    return !isTooClose(x, z, spacing, occupiedTrees);
  };

  const pineTransforms: InstanceTransform[] = [];
  const broadleafTransforms: InstanceTransform[] = [];
  const saplingTransforms: InstanceTransform[] = [];
  const boulderTransforms: InstanceTransform[] = [];
  const fernTransforms: InstanceTransform[] = [];

  // 1. Tall coastal pines (scaled for 6.3m environment_tree_pine_01.glb -> ~7.5m-11.5m world height)
  for (let attempt = 0; attempt < vegConfig.pineCount * 8; attempt++) {
    if (pineTransforms.length >= vegConfig.pineCount) break;
    const x = (rng() * 2 - 1) * halfBounds;
    const z = (rng() * 2 - 1) * halfBounds;
    if (!isValidTreeSpot(x, z, 3.0)) continue;

    const y = sampleTerrainHeight(x, z, terrainConfig) - 0.15;
    const scaleBase = 1.15 + rng() * 0.65;
    pineTransforms.push({
      x,
      y,
      z,
      rotY: rng() * Math.PI * 2,
      tiltX: (rng() - 0.5) * 0.06,
      tiltZ: (rng() - 0.5) * 0.06,
      sx: scaleBase * (0.92 + rng() * 0.16),
      sy: scaleBase * (0.95 + rng() * 0.25),
      sz: scaleBase * (0.92 + rng() * 0.16),
    });
    occupiedTrees.push({ x, z, radius: 2.3 });
  }

  // 2. Ancient island broadleaf trees
  for (let attempt = 0; attempt < vegConfig.broadleafCount * 10; attempt++) {
    if (broadleafTransforms.length >= vegConfig.broadleafCount) break;
    const angle = rng() * Math.PI * 2;
    const dist =
      vegConfig.clearingExclusionRadius +
      1.5 +
      Math.pow(rng(), 0.78) * (halfBounds - vegConfig.clearingExclusionRadius);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (Math.abs(x) > halfBounds || Math.abs(z) > halfBounds) continue;
    if (!isValidTreeSpot(x, z, 3.4)) continue;

    const y = sampleTerrainHeight(x, z, terrainConfig) - 0.3;
    const scaleBase = 0.82 + rng() * 0.52;
    broadleafTransforms.push({
      x,
      y,
      z,
      rotY: rng() * Math.PI * 2,
      tiltX: (rng() - 0.5) * 0.08,
      tiltZ: (rng() - 0.5) * 0.08,
      sx: scaleBase * (0.95 + rng() * 0.18),
      sy: scaleBase * (0.88 + rng() * 0.24),
      sz: scaleBase * (0.95 + rng() * 0.18),
    });
    occupiedTrees.push({ x, z, radius: 2.6 });
  }

  // 3. Understory saplings
  for (let attempt = 0; attempt < vegConfig.saplingCount * 8; attempt++) {
    if (saplingTransforms.length >= vegConfig.saplingCount) break;
    const x = (rng() * 2 - 1) * halfBounds;
    const z = (rng() * 2 - 1) * halfBounds;
    if (!isValidTreeSpot(x, z, 2.0)) continue;

    const y = sampleTerrainHeight(x, z, terrainConfig) - 0.18;
    const scaleBase = 0.75 + rng() * 0.55;
    saplingTransforms.push({
      x,
      y,
      z,
      rotY: rng() * Math.PI * 2,
      tiltX: (rng() - 0.5) * 0.1,
      tiltZ: (rng() - 0.5) * 0.1,
      sx: scaleBase,
      sy: scaleBase * (0.9 + rng() * 0.25),
      sz: scaleBase,
    });
    occupiedTrees.push({ x, z, radius: 1.5 });
  }

  // 4. Scattered boulders
  for (let attempt = 0; attempt < vegConfig.boulderCount * 8; attempt++) {
    if (boulderTransforms.length >= vegConfig.boulderCount) break;
    const x = (rng() * 2 - 1) * (halfBounds - 2);
    const z = (rng() * 2 - 1) * (halfBounds - 2);

    const centerDist = Math.hypot(x, z);
    if (centerDist < 14.5) continue;

    const towerDist = Math.hypot(
      x - terrainConfig.towerPosition.x,
      z - terrainConfig.towerPosition.z
    );
    if (towerDist < 7.8) continue;

    const trailDist = sampleTrailDistance(x, z, terrainConfig);
    if (trailDist < 2.6) continue;

    const y = sampleTerrainHeight(x, z, terrainConfig) - 0.22;
    const s = 0.55 + rng() * 1.45;
    boulderTransforms.push({
      x,
      y,
      z,
      rotY: rng() * Math.PI * 2,
      tiltX: (rng() - 0.5) * 0.35,
      tiltZ: (rng() - 0.5) * 0.35,
      sx: s * (0.85 + rng() * 0.4),
      sy: s * (0.65 + rng() * 0.4),
      sz: s * (0.85 + rng() * 0.4),
    });
  }

  // 5. Ferns & low undergrowth clusters
  for (let attempt = 0; attempt < vegConfig.fernCount * 6; attempt++) {
    if (fernTransforms.length >= vegConfig.fernCount) break;
    const x = (rng() * 2 - 1) * (halfBounds - 4);
    const z = (rng() * 2 - 1) * (halfBounds - 4);

    const centerDist = Math.hypot(x, z);
    if (centerDist < 13.5) continue;

    const towerDist = Math.hypot(
      x - terrainConfig.towerPosition.x,
      z - terrainConfig.towerPosition.z
    );
    if (towerDist < 8.5) continue;

    const trailDist = sampleTrailDistance(x, z, terrainConfig);
    if (trailDist < 2.2) continue;

    const y = sampleTerrainHeight(x, z, terrainConfig) - 0.05;
    const s = 0.8 + rng() * 0.9;
    fernTransforms.push({
      x,
      y,
      z,
      rotY: rng() * Math.PI * 2,
      tiltX: (rng() - 0.5) * 0.14,
      tiltZ: (rng() - 0.5) * 0.14,
      sx: s,
      sy: s * (0.85 + rng() * 0.3),
      sz: s,
    });
  }

  const applyInstances = (
    proto: Mesh,
    list: readonly InstanceTransform[],
    castShadow: boolean,
    mirrorRootX = false
  ): void => {
    if (list.length === 0) {
      proto.setEnabled(false);
      return;
    }
    const buffer = buildThinInstanceMatrices(list, mirrorRootX);
    proto.thinInstanceSetBuffer("matrix", buffer, 16, true);
    proto.thinInstanceRefreshBoundingInfo(true);
    if (castShadow) {
      shadowGenerator.addShadowCaster(proto, false);
    }
  };

  applyInstances(broadleafProto, broadleafTransforms, true);
  applyInstances(saplingProto, saplingTransforms, true);
  applyInstances(boulderProto, boulderTransforms, true);
  applyInstances(fernProto, fernTransforms, false);

  const prototypes: Mesh[] = [
    broadleafProto,
    saplingProto,
    boulderProto,
    fernProto,
  ];

  let pineContainer: AssetContainer | null = null;
  const adaptedStdMaterials: StandardMaterial[] = [];

  const refreshStaticShadows = (sg: ShadowGenerator): void => {
    const shadowMap = sg.getShadowMap();
    if (shadowMap) {
      shadowMap.resetRefreshCounter();
    }
  };

  const applyPineGlb = (
    container: AssetContainer,
    sg: ShadowGenerator
  ): void => {
    pineContainer = container;
    container.addAllToScene();

    // Adapt imported PBR materials to match Verdant Reach's StandardMaterial lighting & fog curve
    // while preserving the GLB's embedded albedo/normal textures and vertex color shading.
    const adaptedMaterials = new Map<PBRMaterial, StandardMaterial>();
    for (const mat of container.materials) {
      if (mat instanceof PBRMaterial) {
        const stdMat = new StandardMaterial(`${mat.name}_std`, scene);
        stdMat.diffuseTexture = mat.albedoTexture;
        stdMat.bumpTexture = mat.bumpTexture;
        // Lift albedo slightly so linear-authored GLB textures match StandardMaterial broadleaf exposure
        const isBark = mat.name.toLowerCase().includes("bark");
        stdMat.diffuseColor = isBark
          ? new Color3(1.75, 1.55, 1.35)
          : new Color3(1.65, 1.75, 1.48);
        stdMat.emissiveColor = isBark
          ? new Color3(0.035, 0.022, 0.014)
          : new Color3(0.024, 0.048, 0.024);
        stdMat.specularColor = new Color3(0.05, 0.06, 0.04);
        stdMat.ambientColor = new Color3(0.35, 0.42, 0.35);
        adaptedMaterials.set(mat, stdMat);
        adaptedStdMaterials.push(stdMat);
      }
    }

    const pineMeshes = container.meshes.filter(
      (m): m is Mesh => m instanceof Mesh && m.getTotalVertices() > 0
    );

    // Check if the glTF __root__ applies a negative-X mirror (R_y(pi) * S(1,1,-1))
    const rootNode = container.meshes[0];
    const hasGlTfRootMirror =
      rootNode !== undefined &&
      rootNode.name === "__root__" &&
      rootNode.scaling.z < 0;

    for (const mesh of pineMeshes) {
      if (mesh.material instanceof PBRMaterial) {
        const mapped = adaptedMaterials.get(mesh.material);
        if (mapped) {
          mesh.material = mapped;
        }
      }
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      applyInstances(mesh, pineTransforms, true, hasGlTfRootMirror);
      prototypes.push(mesh);
    }

    refreshStaticShadows(sg);
  };

  const applyPineFallback = (sg: ShadowGenerator): void => {
    const fallback = createPineFallbackPrototype(scene, foliageMaterial, rng);
    // Match fallback size (~11m) to GLB world scale
    const unscaledTransforms = pineTransforms.map((t) => ({
      ...t,
      sx: t.sx * 0.72,
      sy: t.sy * 0.72,
      sz: t.sz * 0.72,
    }));
    applyInstances(fallback, unscaledTransforms, true);
    prototypes.push(fallback);
    refreshStaticShadows(sg);
  };

  const totalInstances =
    pineTransforms.length +
    broadleafTransforms.length +
    saplingTransforms.length +
    boulderTransforms.length +
    fernTransforms.length;

  return {
    prototypes,
    totalInstances,
    pineTransforms,
    applyPineGlb,
    applyPineFallback,
    dispose: () => {
      for (const mat of adaptedStdMaterials) {
        mat.dispose(false, false);
      }
      adaptedStdMaterials.length = 0;
      pineContainer?.dispose();
      pineContainer = null;
    },
  };
}
