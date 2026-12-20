export type AssetCategory =
  | "environment"
  | "building"
  | "structure"
  | "character";

export interface PlannedAssetDescriptor {
  readonly id: string;
  readonly filename: string;
  readonly publicPath: string;
  readonly category: AssetCategory;
  readonly prototypeStatus: "glb-integrated" | "procedural-greybox" | "not-spawned-yet";
  readonly notes: string;
}

/**
 * Planned GLB asset registry for Echoes of the Wild.
 * Greybox prototypes in WorldScene are structured around these target assets
 * so Blender-authored GLBs can be swapped in via @babylonjs/loaders without
 * restructuring world placement or scene lifecycle code.
 */
export const PLANNED_ASSET_MANIFEST = {
  treePine01: {
    id: "treePine01",
    filename: "environment_tree_pine_01.glb",
    publicPath: "/assets/models/environment_tree_pine_01.glb",
    category: "environment",
    prototypeStatus: "glb-integrated",
    notes: "Blender 5.3.1 GLB asset loaded and thin-instanced across Verdant Reach.",
  },
  rockLarge01: {
    id: "rockLarge01",
    filename: "environment_rock_large_01.glb",
    publicPath: "/assets/models/environment_rock_large_01.glb",
    category: "environment",
    prototypeStatus: "procedural-greybox",
    notes: "Replaced currently by thin-instanced procedural mossy boulder prototypes.",
  },
  researchStation01: {
    id: "researchStation01",
    filename: "building_research_station_01.glb",
    publicPath: "/assets/models/building_research_station_01.glb",
    category: "building",
    prototypeStatus: "not-spawned-yet",
    notes: "Reserved for future Phase 03/04 outpost integration.",
  },
  resonanceTower01: {
    id: "resonanceTower01",
    filename: "structure_resonance_tower_01.glb",
    publicPath: "/assets/models/structure_resonance_tower_01.glb",
    category: "structure",
    prototypeStatus: "procedural-greybox",
    notes: "Replaced currently by the distant procedural Resonance Tower landmark.",
  },
  explorerV01: {
    id: "explorerV01",
    filename: "character_explorer_v01.glb",
    publicPath: "/assets/models/character_explorer_v01.glb",
    category: "character",
    prototypeStatus: "not-spawned-yet",
    notes: "Reserved for future player character implementation.",
  },
} as const satisfies Record<string, PlannedAssetDescriptor>;
