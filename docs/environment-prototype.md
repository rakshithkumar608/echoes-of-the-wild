# Echoes of the Wild — Environment Prototype (Phase 03, Step 04)

This document describes the first playable 3D environment prototype for **Region 01: Verdant Reach**.

## 1. Environment Structure

The 3D runtime is organized around a strict separation between engine lifecycle, React mounting, and world composition:

- `src/components/GameViewport.tsx` — React component that owns the `<canvas>` ref, initializes `GameEngine` inside `useEffect`, and calls `game.dispose()` on unmount (compatible with React 19 `StrictMode` double-mount).
- `src/styles/game.css` — Full-viewport container and canvas layout rules (`display: block`, `width: 100%`, `height: 100%`, `touch-action: none`).
- `src/game/core/GameEngine.ts` — Owns the Babylon.js `Engine`, `Scene`, `WorldScene` instance, render loop, `window` `resize` + `ResizeObserver` handling, and idempotent `dispose()`.
- `src/game/scenes/WorldScene.ts` — Composes Region 01: Verdant Reach inside the `Scene`, wires the developer orbit camera, and runs lightweight per-frame updates (camera terrain-clearance clamping and Resonance Tower energy pulse).
- `src/game/world/worldConfig.ts` — Centralized typed configuration for terrain dimensions, atmosphere, lighting, fog, camera limits, and vegetation counts.
- `src/game/world/terrain.ts` — Deterministic `sampleTerrainHeight(x, z)` function and 180m × 180m `MeshBuilder.CreateGround` terrain builder with vertex-color blending (clearing meadow, forest moss, winding approach trail, and rocky ridges).
- `src/game/world/atmosphere.ts` — Gradient sky dome, `FOGMODE_EXP2` atmospheric fog, `HemisphericLight` ambient fill, `DirectionalLight` sun, static `ShadowGenerator` (`REFRESHRATE_RENDER_ONCE`), and ACES tone mapping.
- `src/game/world/vegetation.ts` — Seeded non-grid placement using Babylon.js `ThinInstance` buffers for three tree archetypes (tall coastal pine, broad island tree, slender understory sapling), mossy boulders, and low ferns.
- `src/game/world/landmarks.ts` — Distant Resonance Tower prototype on an elevated stone terrace with subtle cyan energy accents, plus weathered waystones and a rune-inlaid stone circle at the central clearing.
- `src/game/world/assetManifest.ts` — Planned GLB asset registry mapping prototype placeholders to future Blender-exported `.glb` paths under `public/assets/models/`.

## 2. How to Run the Game

Install dependencies (if not already installed) and start the Vite development server:

```bash
npm install
npm run dev
```

To type-check and build the production bundle:

```bash
npm run build
```

To preview the production build locally:

```bash
npm run preview
```

To run ESLint:

```bash
npm run lint
```

## 3. Developer Camera Controls

`WorldScene` configures a Babylon.js `ArcRotateCamera` (`verdantDevOrbitCamera`) aimed across the central clearing toward the distant Resonance Tower:

- **Rotate / Orbit:** Left-click and drag.
- **Zoom:** Mouse wheel / trackpad scroll, clamped between `minRadius: 6` m and `maxRadius: 68` m.
- **Pan:** Right-click (or Ctrl + Left-click) drag, bounded within `±52` m of the clearing center so the camera stays inside the island interior.
- **Ground-Clearance Protection:**
  - `upperBetaLimit` prevents orbiting beneath the horizon plane.
  - On every frame before render, `WorldScene.enforceCameraGroundClearance()` queries `sampleTerrainHeight(x, z)` at both the camera target and camera position, clamping `camera.beta` (and lifting `target.y` as a fallback) so the camera maintains at least `1.6` m of clearance above undulating terrain slopes.

## 4. Replacing Temporary Geometry with GLB Assets

All current meshes in Verdant Reach are procedural greybox prototypes. Future production assets are organized under `public/assets/models/` using the conventions registered in `src/game/world/assetManifest.ts`:

| Placeholder / Role | Planned Asset Path |
| --- | --- |
| Tall pine / conifer (**integrated GLB**) | `public/assets/models/environment_tree_pine_01.glb` |
| Mossy boulder prototype | `public/assets/models/environment_rock_large_01.glb` |
| Distant Resonance Tower prototype | `public/assets/models/structure_resonance_tower_01.glb` |
| Future research outpost | `public/assets/models/building_research_station_01.glb` |
| Future playable explorer character | `public/assets/models/character_explorer_v01.glb` |

When Blender-authored `.glb` files are ready:

1. Place exported `.glb` files in `public/assets/models/` (runtime URL `/assets/models/<filename>.glb`).
2. Load models via `@babylonjs/loaders` (`ImportMeshAsync` / `LoadAssetContainerAsync`).
3. For repeated vegetation (`environment_tree_pine_01.glb`, `environment_rock_large_01.glb`), extract the loaded child meshes from an `AssetContainer`, keep a single prototype hierarchy, and feed the existing placement matrices from `vegetation.ts` into `thinInstanceSetBuffer("matrix", ...)`.
4. For hero landmarks (`structure_resonance_tower_01.glb`), parent the loaded root node to `towerRoot` in `landmarks.ts` and preserve `towerBaseY = sampleTerrainHeight(...)`.

## 5. Known Limitations of This Prototype

- **Procedural Greybox Art:** Terrain, trees, rocks, ferns, ruins, and the Resonance Tower use procedural Babylon.js geometry and vertex colors; no `.glb` assets, PBR normal/roughness textures, or authored shaders are present yet.
- **Static Shadow Map:** `ShadowGenerator` uses `REFRESHRATE_RENDER_ONCE` for low runtime GPU cost since all shadow casters are currently static. When dynamic entities (such as the player character or moving wildlife) are added, switch the shadow map refresh rate back to `REFRESHRATE_RENDER_EVERYFRAME` or add a dedicated dynamic shadow frustum.
- **No Physics or Collision Volumes:** Ground clearance is enforced analytically via `sampleTerrainHeight(x, z)`; mesh colliders and character movement physics are not implemented yet.
- **No Gameplay Systems:** Player character, quests, combat, inventory, audio, and Echo Core mechanics are intentionally out of scope for this step.
