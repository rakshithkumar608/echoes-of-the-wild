import {
  Color3,
  Mesh,
  MeshBuilder,
  PointLight,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { sampleTerrainHeight } from "./terrain";
import type { TerrainConfig } from "./worldConfig";

export interface LandmarksRig {
  readonly root: TransformNode;
  readonly titleExplorerAnchor: TransformNode;
  readonly update: (elapsedSeconds: number) => void;
}

/**
 * Creates the distant Resonance Tower prototype (placeholder for structure_resonance_tower_01.glb)
 * and weathered ancient stone ruin markers framing the central clearing sightline.
 */
export function createLandmarks(
  scene: Scene,
  terrainConfig: TerrainConfig,
  shadowGenerator: ShadowGenerator
): LandmarksRig {
  const root = new TransformNode("verdantLandmarksRoot", scene);

  // Shared muted ancient stone material
  const stoneMat = new StandardMaterial("ancientStoneMat", scene);
  stoneMat.diffuseColor = new Color3(0.40, 0.43, 0.44);
  stoneMat.specularColor = new Color3(0.08, 0.09, 0.10);
  stoneMat.ambientColor = new Color3(0.32, 0.36, 0.37);

  const darkStoneMat = new StandardMaterial("ancientDarkStoneMat", scene);
  darkStoneMat.diffuseColor = new Color3(0.28, 0.31, 0.33);
  darkStoneMat.specularColor = new Color3(0.07, 0.08, 0.09);
  darkStoneMat.ambientColor = new Color3(0.26, 0.29, 0.31);

  // Subtle cyan energy accent material
  const cyanEnergyMat = new StandardMaterial("resonanceCyanMat", scene);
  cyanEnergyMat.diffuseColor = new Color3(0.18, 0.85, 0.94);
  cyanEnergyMat.emissiveColor = new Color3(0.14, 0.78, 0.88);
  cyanEnergyMat.specularColor = new Color3(0.4, 0.9, 1.0);

  // --- 1. Distant Resonance Tower Prototype ---
  const towerX = terrainConfig.towerPosition.x;
  const towerZ = terrainConfig.towerPosition.z;
  const towerBaseY = sampleTerrainHeight(towerX, towerZ, terrainConfig);

  const towerRoot = new TransformNode("proto_structure_resonance_tower_01", scene);
  towerRoot.parent = root;
  towerRoot.position.set(towerX, towerBaseY, towerZ);
  // Orient toward the central clearing
  towerRoot.rotation.y = Math.atan2(-towerX, -towerZ);

  const registerStaticStone = (mesh: Mesh, mat: StandardMaterial): Mesh => {
    mesh.material = mat;
    mesh.receiveShadows = true;
    mesh.isPickable = false;
    shadowGenerator.addShadowCaster(mesh, false);
    return mesh;
  };

  // Stepped octagonal foundation plinth
  const baseLower = registerStaticStone(
    MeshBuilder.CreateCylinder(
      "towerBaseLower",
      { height: 1.8, diameterTop: 12.2, diameterBottom: 13.6, tessellation: 8 },
      scene
    ),
    darkStoneMat
  );
  baseLower.parent = towerRoot;
  baseLower.position.y = 0.6;

  const baseUpper = registerStaticStone(
    MeshBuilder.CreateCylinder(
      "towerBaseUpper",
      { height: 1.6, diameterTop: 8.8, diameterBottom: 10.2, tessellation: 8 },
      scene
    ),
    stoneMat
  );
  baseUpper.parent = towerRoot;
  baseUpper.position.y = 2.1;

  // Central fluted monolith core
  const spireShaft = registerStaticStone(
    MeshBuilder.CreateCylinder(
      "towerSpireShaft",
      { height: 22.0, diameterTop: 2.3, diameterBottom: 4.5, tessellation: 8 },
      scene
    ),
    stoneMat
  );
  spireShaft.parent = towerRoot;
  spireShaft.position.y = 13.6;

  // Upper ancient crown collar
  const upperCollar = registerStaticStone(
    MeshBuilder.CreateCylinder(
      "towerUpperCollar",
      { height: 1.4, diameterTop: 5.0, diameterBottom: 3.6, tessellation: 8 },
      scene
    ),
    darkStoneMat
  );
  upperCollar.parent = towerRoot;
  upperCollar.position.y = 21.8;

  // Four angled stone buttress ribs framing the tower silhouette
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const ribPivot = new TransformNode(`towerRibPivot_${i}`, scene);
    ribPivot.parent = towerRoot;
    ribPivot.rotation.y = angle;

    const rib = registerStaticStone(
      MeshBuilder.CreateBox(
        `towerButtressRib_${i}`,
        { width: 1.15, height: 17.5, depth: 1.75 },
        scene
      ),
      darkStoneMat
    );
    rib.parent = ribPivot;
    rib.position.set(0, 10.6, 3.05);
    rib.rotation.x = -0.095;

    // Subtle vertical cyan energy conduit inset along the outer face
    const conduit = MeshBuilder.CreateBox(
      `towerConduit_${i}`,
      { width: 0.18, height: 12.0, depth: 0.14 },
      scene
    );
    conduit.parent = rib;
    conduit.position.set(0, 0.8, 0.88);
    conduit.material = cyanEnergyMat;
    conduit.isPickable = false;
  }

  // Suspended stone halo ring & glowing cyan energy core at the spire apex
  const haloRing = registerStaticStone(
    MeshBuilder.CreateTorus(
      "towerHaloRing",
      { diameter: 6.4, thickness: 0.55, tessellation: 20 },
      scene
    ),
    stoneMat
  );
  haloRing.parent = towerRoot;
  haloRing.position.y = 26.2;
  haloRing.rotation.x = Math.PI * 0.42;

  const cyanCore = MeshBuilder.CreateIcoSphere(
    "towerCyanCore",
    { radius: 1.05, subdivisions: 1, flat: true },
    scene
  );
  cyanCore.parent = towerRoot;
  cyanCore.position.y = 26.2;
  cyanCore.scaling.set(0.85, 1.55, 0.85);
  cyanCore.material = cyanEnergyMat;
  cyanCore.isPickable = false;

  const cyanRingBand = MeshBuilder.CreateTorus(
    "towerCyanBand",
    { diameter: 3.9, thickness: 0.14, tessellation: 24 },
    scene
  );
  cyanRingBand.parent = towerRoot;
  cyanRingBand.position.y = 22.55;
  cyanRingBand.material = cyanEnergyMat;
  cyanRingBand.isPickable = false;

  // Local subtle cyan point light around the tower apex
  const towerGlowLight = new PointLight(
    "towerApexCyanLight",
    new Vector3(towerX, towerBaseY + 26.2, towerZ),
    scene
  );
  towerGlowLight.diffuse = new Color3(0.20, 0.88, 0.96);
  towerGlowLight.intensity = 1.2;
  towerGlowLight.range = 22;

  // --- 2. Central Clearing Ancient Waystone Ruin Markers ---
  // Frames the sightline along the trail toward the distant tower
  const clearingPillars: ReadonlyArray<{
    x: number;
    z: number;
    height: number;
    tiltX: number;
    tiltZ: number;
    rotY: number;
    hasRune: boolean;
  }> = [
    { x: -2.4, z: 14.5, height: 3.1, tiltX: 0.04, tiltZ: -0.05, rotY: 0.3, hasRune: true },
    { x: 4.9, z: 15.6, height: 2.6, tiltX: -0.06, tiltZ: 0.07, rotY: -0.4, hasRune: true },
    { x: -9.8, z: 6.2, height: 1.9, tiltX: 0.12, tiltZ: 0.08, rotY: 1.1, hasRune: false },
    { x: 10.6, z: -4.4, height: 1.5, tiltX: -0.08, tiltZ: 0.14, rotY: 0.7, hasRune: false },
  ];

  for (let i = 0; i < clearingPillars.length; i++) {
    const p = clearingPillars[i];
    const py = sampleTerrainHeight(p.x, p.z, terrainConfig);
    const pillar = registerStaticStone(
      MeshBuilder.CreateBox(
        `clearingWaystone_${i}`,
        { width: 0.95, height: p.height, depth: 0.85 },
        scene
      ),
      stoneMat
    );
    pillar.parent = root;
    pillar.position.set(p.x, py + p.height * 0.44, p.z);
    pillar.rotation.set(p.tiltX, p.rotY, p.tiltZ);

    if (p.hasRune) {
      const runeStrip = MeshBuilder.CreateBox(
        `waystoneRune_${i}`,
        { width: 0.12, height: p.height * 0.45, depth: 0.9 },
        scene
      );
      runeStrip.parent = pillar;
      runeStrip.position.set(0, 0.15, 0);
      runeStrip.material = cyanEnergyMat;
      runeStrip.isPickable = false;
    }
  }

  // Low weathered stone circle / stepping slabs in the clearing foreground
  const altarX = 0;
  const altarZ = 0;
  const altarY = sampleTerrainHeight(altarX, altarZ, terrainConfig);
  const clearingDisc = MeshBuilder.CreateCylinder(
    "clearingStoneCircle",
    { height: 0.22, diameter: 5.6, tessellation: 12 },
    scene
  );
  clearingDisc.material = darkStoneMat;
  clearingDisc.receiveShadows = true;
  clearingDisc.isPickable = false;
  clearingDisc.parent = root;
  clearingDisc.position.set(altarX, altarY + 0.03, altarZ);

  const clearingInnerRing = MeshBuilder.CreateTorus(
    "clearingRuneRing",
    { diameter: 4.1, thickness: 0.07, tessellation: 24 },
    scene
  );
  clearingInnerRing.parent = root;
  clearingInnerRing.position.set(altarX, altarY + 0.15, altarZ);
  clearingInnerRing.material = cyanEnergyMat;
  clearingInnerRing.isPickable = false;

  // --- 3. Right-Foreground Ancient Rune Monument (frames title composition) ---
  const ruinX = 5.4;
  const ruinZ = 3.2;
  const ruinY = sampleTerrainHeight(ruinX, ruinZ, terrainConfig);
  const ruinCluster = new TransformNode("foregroundRuneMonument", scene);
  ruinCluster.parent = root;
  ruinCluster.position.set(ruinX, ruinY, ruinZ);
  ruinCluster.rotation.y = -0.52;

  const ruinStepBase = registerStaticStone(
    MeshBuilder.CreateBox(
      "ruinStepBase",
      { width: 3.1, height: 0.65, depth: 2.3 },
      scene
    ),
    darkStoneMat
  );
  ruinStepBase.parent = ruinCluster;
  ruinStepBase.position.set(0, 0.25, 0);

  const ruinMonolith = registerStaticStone(
    MeshBuilder.CreateBox(
      "ruinMonolith",
      { width: 1.55, height: 4.2, depth: 1.35 },
      scene
    ),
    stoneMat
  );
  ruinMonolith.parent = ruinCluster;
  ruinMonolith.position.set(0.2, 2.35, 0);

  const ruinCapSlab = registerStaticStone(
    MeshBuilder.CreateBox(
      "ruinCapSlab",
      { width: 1.9, height: 0.45, depth: 1.65 },
      scene
    ),
    darkStoneMat
  );
  ruinCapSlab.parent = ruinCluster;
  ruinCapSlab.position.set(0.2, 4.55, 0);
  ruinCapSlab.rotation.z = -0.05;

  // Recessed cyan glyph frame + diamond emblem facing the title camera
  const glyphVertical = MeshBuilder.CreateBox(
    "ruinGlyphVertical",
    { width: 0.14, height: 2.2, depth: 1.42 },
    scene
  );
  glyphVertical.parent = ruinMonolith;
  glyphVertical.position.set(0, 0.35, 0);
  glyphVertical.material = cyanEnergyMat;
  glyphVertical.isPickable = false;

  const glyphRing = MeshBuilder.CreateTorus(
    "ruinGlyphRing",
    { diameter: 0.85, thickness: 0.08, tessellation: 16 },
    scene
  );
  glyphRing.parent = ruinMonolith;
  glyphRing.position.set(0, -0.55, -0.7);
  glyphRing.rotation.x = Math.PI / 2;
  glyphRing.material = cyanEnergyMat;
  glyphRing.isPickable = false;

  const ruinSideSlab = registerStaticStone(
    MeshBuilder.CreateBox(
      "ruinSideSlab",
      { width: 1.25, height: 1.4, depth: 1.05 },
      scene
    ),
    stoneMat
  );
  ruinSideSlab.parent = ruinCluster;
  ruinSideSlab.position.set(-1.35, 0.85, -0.35);
  ruinSideSlab.rotation.set(0.08, 0.32, -0.12);

  const ruinGlyphLight = new PointLight(
    "ruinCyanLight",
    new Vector3(ruinX - 0.6, ruinY + 2.2, ruinZ - 1.1),
    scene
  );
  ruinGlyphLight.diffuse = new Color3(0.18, 0.88, 0.96);
  ruinGlyphLight.intensity = 0.55;
  ruinGlyphLight.range = 8.5;

  // --- 4. Reserved Explorer Anchor for Title Overlook ---
  // Positioned cleanly on the left-center overlook looking toward the Resonance Tower.
  // Ready to host character_explorer_v01.glb when produced (no 2D substitute).
  const anchorX = -2.5;
  const anchorZ = -3.5;
  const anchorY = sampleTerrainHeight(anchorX, anchorZ, terrainConfig);
  const titleExplorerAnchor = new TransformNode("titleExplorerAnchor", scene);
  titleExplorerAnchor.parent = root;
  titleExplorerAnchor.position.set(anchorX, anchorY, anchorZ);
  titleExplorerAnchor.rotation.y = Math.atan2(
    towerX - anchorX,
    towerZ - anchorZ
  );

  // Pre-allocated animation state (zero per-frame heap allocations)
  const coreBaseY = 26.2;
  const update = (elapsedSeconds: number): void => {
    cyanCore.rotation.y = elapsedSeconds * 0.45;
    cyanCore.position.y = coreBaseY + Math.sin(elapsedSeconds * 1.4) * 0.28;
    haloRing.rotation.z = elapsedSeconds * 0.18;

    const pulse = 0.72 + Math.sin(elapsedSeconds * 1.8) * 0.14;
    cyanEnergyMat.emissiveColor.set(0.12 * pulse, 0.82 * pulse, 0.94 * pulse);
    towerGlowLight.intensity = 1.0 + Math.sin(elapsedSeconds * 1.8) * 0.25;
    ruinGlyphLight.intensity = 0.45 + Math.sin(elapsedSeconds * 1.8 + 0.8) * 0.12;
  };

  return { root, titleExplorerAnchor, update };
}
