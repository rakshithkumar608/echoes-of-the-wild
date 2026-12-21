# ECHOES OF THE WILD — Initial Production Audit

**Audit Date:** 2026-12-21  
**Workspace Audited:** `D:\echoes-of-the-wild`  
**Audit Scope:** Read-only full repository, runtime, tooling, asset pipeline, and gap assessment against the target multi-territory adventure game.

---

## 1. Repository Overview

### 1.1 Git & Branch Status
- **Active Branch:** `main` (up to date with `origin/main` at `https://github.com/rakshithkumar608/echoes-of-the-wild.git`).
- **Working Tree:** Clean (`nothing to commit, working tree clean` at commit `21ab818`).
- **Recent Commits:**
  - `21ab818` — `feat: add procedural explorer character asset generator and initial model files`
  - `9508c7a` — `feat: add procedural pine tree asset generation script and world generation system`
  - `aec1514` — `feat: initialize React, TypeScript, and Vite project with Babylon.js world prototype`
  - `fcc0389` — `Initial commit`

### 1.2 Directory Structure (Excluding `node_modules/`, `dist/`, `.git/`)
- `src/` — Application source:
  - `src/main.tsx`, `src/App.tsx`, `src/App.css` *(unused template CSS)*, `src/index.css`
  - `src/state/gameStore.ts` — Zustand store (`ScreenMode`, `TitleModalKind`, `GameSettings`)
  - `src/components/GameViewport.tsx` — React canvas mount & `GameEngine` lifecycle bridge
  - `src/components/title/` — `TitleScreen.tsx`, `TitleBackdrop.tsx`, `TitleCharacterStage.tsx`, `GameLogo.tsx`, `TitleMenu.tsx`, `TitleModals.tsx`, `TitleFooter.tsx`, `AtmosphericOverlay.tsx`
  - `src/game/core/GameEngine.ts` — Babylon.js `Engine` + `Scene` lifecycle & render loop
  - `src/game/scenes/WorldScene.ts` — Region 01 (`Verdant Reach`) composition & developer orbit camera
  - `src/game/world/` — `worldConfig.ts`, `terrain.ts`, `atmosphere.ts`, `vegetation.ts`, `landmarks.ts`, `assetManifest.ts`
  - `src/styles/` — `game.css`, `title.css`
  - `src/assets/` — Unused Vite starter graphics (`hero.png`, `react.svg`, `vite.svg`)
- `public/` — Static runtime assets served at `/`:
  - `public/assets/models/` — `environment_tree_pine_01.glb` *(no character GLB present)*
  - `public/assets/ui/` — `echoes_emblem.png`, `echoes_wordmark.png`, `explorer_title_character.png`, `title_background_verdant_reach.jpg`
  - `public/favicon.svg`, `public/icons.svg` *(template leftovers)*
- `assets/` — Offline Blender 5.3.1 source workspace:
  - `assets/environment/trees/` — `scripts/build_environment_tree_pine_01.py`, `models/environment_tree_pine_01.blend` (+ `.blend1` backup), `references/environment_tree_pine_01_preview.png`
  - `assets/characters/explorer/` — `scripts/build_explorer_character_v01.py`, `models/explorer_character_blockout_v01_ref.blend`, `models/explorer_character_v01.blend` (+ `.blend1` backup), `references/explorer_{front,back,side,idle}_preview.png`
- `docs/` — `environment-prototype.md`, `title-screen-v02-plan.md`, `ASSET_CREDITS.md`
- Root configs: `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `eslint.config.js`, `index.html`, `README.md` *(Vite template default)*, `LICENSE`, `.gitignore`, `.vscode/settings.json`.

### 1.3 Toolchain & Dependencies (`package.json`)
| Category | Package / Tool | Version | Notes |
| --- | --- | --- | --- |
| Runtime UI | `react`, `react-dom` | `^19.3.1` | Mounted with `StrictMode` in `src/main.tsx` |
| State | `zustand` | `^5.1.0` | Currently UI/title/settings state only (`gameStore.ts`) |
| 3D Engine | `@babylonjs/core`, `@babylonjs/loaders` | `^9.40.0` | WebGL rendering & glTF/GLB loader |
| Icons / Fonts | `lucide-react`, Google Fonts (`Cinzel`, `Inter`) | `^1.94.0` | Fonts loaded remotely via `index.html` |
| Build & TS | `vite`, `typescript`, `@vitejs/plugin-react` | `^8.4.3` / `~6.0.3` / `^6.3.1` | `tsc -b && vite build` |
| Lint | `eslint`, `typescript-eslint`, `react-hooks`, `react-refresh` | `^10.17.0` / `^8.75.0` | Configured in `eslint.config.js` (basic `recommended`, not type-checked) |
| Test Tooling | `vitest`, `@playwright/test` | `^5.1.2` / `^1.66.1` | Installed in `devDependencies`, **no `test` script & zero test files exist** |
| 3D Authoring | Blender (`D:\Blender\blender.exe`) | `5.3.1` | Installed at `D:\Blender\blender.exe` *(scripts reference old path `D:\blender.exe`)* |

---

## 2. Existing Systems

### 2.1 React Shell & State Management (`App.tsx`, `gameStore.ts`)
- `useGameStore` manages `screenMode` (`"title" | "playing"`), `activeModal` (`"none" | "settings" | "credits" | "inventory" | "quit"`), `hasSaveData` (hardcoded `false`), and `settings` (`fogDensity`, `atmosphericEffects`, `cameraParallax`).
- `App.tsx` renders `<GameViewport />` persistently underneath; conditionally renders `<TitleBackdrop />` and `<TitleScreen />` in `"title"` mode, or a minimal `"Title Screen (Esc)"` return button in `"playing"` mode. Pressing `Escape` in `"playing"` mode returns to the title screen.
- **No game loop state, player HUD, quest state, inventory items, save serialization, or audio state exists yet.**

### 2.2 Title Screen System (`src/components/title/*`, `src/styles/title.css`)
- Multi-layered React + CSS presentation:
  - `TitleBackdrop`: Fullscreen JPEG (`title_background_verdant_reach.jpg`) with slow drift, mouse pointer parallax, animated valley mist layers, and radial pulse aligned over the painted tower.
  - `TitleCharacterStage`: Foreground 2.5D cutout layer rendering `/assets/ui/explorer_title_character.png` with entrance reveal (`eotw-explorer-enter`), subtle breathing/sway (`eotw-explorer-idle`), pointer parallax (`±24px`/`±12px`), masked sunrise rim highlight, pulsing cyan backpack/wrist glows, drifting motes, and bottom mist fade.
  - `GameLogo`: Separate `echoes_emblem.png` and `echoes_wordmark.png` with CSS sheen/shimmer and motes.
  - `TitleMenu`: Keyboard (`ArrowUp`/`ArrowDown`) and pointer menu (`Continue` disabled when `!hasSaveData`, `New Game`, `Settings`, `Inventory` placeholder modal, `Credits`, `Quit` browser notice).
  - `TitleModals`: Working modal for live settings (`fogDensity`, `atmosphericEffects`, `cameraParallax`, Reset Defaults) and informational modals for Inventory/Credits/Quit.

### 2.3 Babylon.js Engine Lifecycle (`GameEngine.ts`, `GameViewport.tsx`)
- `GameViewport.tsx` creates one `GameEngine` on mount and calls `game.dispose()` on unmount (`StrictMode`-safe).
- `GameEngine.ts` creates `Engine` (`antialias: true`, `stencil: true`), instantiates `Scene` and `WorldScene`, tracks `window.resize` + `ResizeObserver`, and pauses continuous 3D renders after frame 1 when `isPaused && hasRenderedInitialFrame` (`screenMode === "title"`).
- `dispose()` stops the render loop, disconnects observers/listeners, and disposes `WorldScene`, `Scene`, and `Engine`.

### 2.4 World Scene Prototype (`WorldScene.ts`, `src/game/world/*`)
- **Single prototype region (`VERDANT_REACH_CONFIG`):** `180m × 180m` ground (`128` subdivisions) using analytical `sampleTerrainHeight(x, z)` with a `19m` central clearing, trail depression toward `(14, 62)`, perimeter rim ridges, and a flattened `4.6m` elevated terrace for the Resonance Tower. Vertex colors blend meadow, forest floor, trail, and rock slope.
- **Atmosphere (`atmosphere.ts`):** Gradient vertex-colored sky dome (`diameter: 420`), `FOGMODE_EXP2` (`fogDensity: 0.0068`), ACES tone mapping, `HemisphericLight`, `DirectionalLight` with static `1024×1024` `ShadowGenerator` (`REFRESHRATE_RENDER_ONCE`), and additive `ParticleSystem` (`80` max Echo spores).
- **Vegetation (`vegetation.ts`):** Deterministic seeded placement (`seed: 20260403`) excluding clearing, trail sightline, and tower terrace:
  - `145` tall coastal pines (async load of `environment_tree_pine_01.glb` adapted from `PBRMaterial` to `StandardMaterial`, thin-instanced across trunk/branches/foliage meshes, with fallback procedural merged cone pine if GLB fails).
  - Procedural vertex-colored `ThinInstance` prototypes: `95` broadleaf trees, `150` saplings, `75` icosphere boulders, `240` box-frond ferns.
- **Landmarks (`landmarks.ts`):** Procedural greybox Resonance Tower (stepped cylinders, 4 box buttress ribs, cyan conduit strips, rotating core icosphere, rotating halo torus, pulsing `PointLight`), 4 clearing waystones, clearing stone circle/rune ring, right-foreground rune monument, and an unused `titleExplorerAnchor` `TransformNode`.

### 2.5 Player & Camera Implementation
- **Player Character:** **None in 3D runtime.** No player entity, character controller, movement physics, input mapping, or collision system exists.
- **Camera (`WorldScene.ts`):** Developer-only `ArcRotateCamera` (`verdantDevOrbitCamera`) switching smoothly between a cinematic `titlePose` (unused visually while `TitleBackdrop` covers the canvas) and `playPose` (`radius: 21m`, clamped `6m–68m`, `maxPanDistance: 52m`, and per-frame analytical `enforceCameraGroundClearance()` keeping `>= 1.6m` above `sampleTerrainHeight`).

---

## 3. Asset Inventory

All asset details below were inspected directly from `public/assets/`, `assets/`, GLB JSON headers, Pillow image reads, and headless Blender 5.3.1 read-only inspections.

### 3.1 Exported Runtime 3D Assets (`public/assets/models/`)
| Asset | Format | Size | Role | Geometry / Topology | Materials & Textures | Rigging & Animation | Babylon.js Test Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `public/assets/models/environment_tree_pine_01.glb` | GLB (glTF 2.0) | `1,497,708 B` (~1.43 MB) | Exported runtime environment prop | 3 meshes (`7,070` verts, `7,020` tris) | Yes (`M_PineBark_01`, `M_PineFoliage_01`; 6 embedded PNGs: BaseColor, Normal, Roughness) | None (`0` skins, `0` animations) | **Tested & active in `WorldScene`**: loads via `LoadAssetContainerAsync`, thin-instanced (`145`×); *materials overridden to `StandardMaterial` at runtime* |

> **Missing Planned Runtime GLBs** (listed in `src/game/world/assetManifest.ts` with zero files on disk):
> - `public/assets/models/environment_rock_large_01.glb` (`procedural-greybox`)
> - `public/assets/models/building_research_station_01.glb` (`not-spawned-yet`)
> - `public/assets/models/structure_resonance_tower_01.glb` (`procedural-greybox`)
> - `public/assets/models/character_explorer_v01.glb` (`not-spawned-yet`; rejected procedural character is not shipped in `public/`)

### 3.2 Blender Source Files & Previews (`assets/`)
| File | Format | Size | Origin / Role | Geometry / Rig / Actions (Verified in Blender 5.3.1) | Status / Notes |
| --- | --- | --- | --- | --- | --- |
| `assets/environment/trees/models/environment_tree_pine_01.blend` | `.blend` (5.3.1) | `1,525,117 B` | Source file for runtime pine GLB | 4 meshes (`9,160` verts, `17,262` polys incl. preview ground), 3 materials, 6 packed images, 0 armatures | Active source for `environment_tree_pine_01.glb`; `.blend1` backup (`1,286,199 B`) also committed |
| `assets/environment/trees/scripts/build_environment_tree_pine_01.py` | `.py` | `37,026 B` | Procedural Blender generator | Rebuilds pine `.blend`, `.glb`, preview PNG | Docstring still references `D:\blender.exe` |
| `assets/environment/trees/references/environment_tree_pine_01_preview.png` | PNG RGBA | `1,170,350 B` | Studio preview render (`1280×960`) | Render artifact | Reference image |
| `assets/characters/explorer/models/explorer_character_blockout_v01_ref.blend` | `.blend` (5.3.1) | `129,636 B` | Preserved primitive blockout reference | 15 meshes (`1,598` verts, `1,636` polys), 1 default material, 0 armatures, 0 animations | Reference blockout only; **not exported / not playable** |
| `assets/characters/explorer/models/explorer_character_v01.blend` | `.blend` (5.3.1) | `4,576,944 B` | Procedural explorer prototype *(rejected visually)* | 17 meshes (`15,055` verts, `14,950` polys), 10 materials, 24 packed textures (`512×512`), 1 armature (`Explorer_Armature`, 32 bones), 3 actions (`Explorer_Idle`, `Explorer_Breathing`, `M_Explorer_EchoCore_CyanAction`) | **Not production-ready** (rejected stylized procedural face/silhouette; `.blend1` `4,576,872 B` also committed; GLB not in `public/`) |
| `assets/characters/explorer/scripts/build_explorer_character_v01.py` | `.py` | `70,097 B` | Procedural character generator | Builds rejected `explorer_character_v01.blend` | Unused in runtime; references `D:\blender.exe` |
| `assets/characters/explorer/references/explorer_{front,back,side,idle}_preview.png` | PNG RGBA | `1,055,927 B`–`1,079,788 B` | Studio renders (`960×1120` each) | Previews of rejected procedural explorer | Reference / superseded |

### 3.3 Runtime UI Image Assets (`public/assets/ui/`)
| Asset | Format | Resolution | Size | Usage & Notes |
| --- | --- | --- | --- | --- |
| `public/assets/ui/title_background_verdant_reach.jpg` | JPEG RGB | `1344×756` | `860,295 B` | Title screen backdrop (`TitleBackdrop.tsx`) |
| `public/assets/ui/echoes_emblem.png` | PNG RGBA | `827×934` | `981,190 B` | Transparent emblem crest (`GameLogo.tsx`) |
| `public/assets/ui/echoes_wordmark.png` | PNG RGBA | `955×330` | `367,356 B` | Transparent wordmark (`GameLogo.tsx`) |
| `public/assets/ui/explorer_title_character.png` | PNG RGBA | `1001×1687` | `1,660,623 B` | Alpha-extracted explorer cutout (`TitleCharacterStage.tsx`); **not credited in `docs/ASSET_CREDITS.md` yet** |

> **Note:** No production 3D assets exist yet for the explorer character, rocks, ancient ruins, research station, Resonance Tower, interactive props, or any regions outside the Region 01 clearing prototype.

---

## 4. Verified Functionality

Observed directly during this audit:
1. **TypeScript Compilation & Production Bundle (`npm run build`):** `tsc -b && vite build` exited with code `0` (`✓ 5598 modules transformed`, built in `23.68s`).
2. **Static Linting (`npm run lint`):** `eslint .` exited with code `0` across all `.ts`/`.tsx` files.
3. **Blender 5.3.1 Source Read Validation:** All 3 `.blend` files opened cleanly in headless `D:\Blender\blender.exe` (exit code `0`) and verified exact mesh, material, image, armature, and action metadata.
4. **Architectural Foundations Working in Code (verified by inspection and build):**
   - Clean separation between React lifecycle (`GameViewport.tsx`), Babylon engine lifecycle (`GameEngine.ts`), scene composition (`WorldScene.ts`), and typed config (`worldConfig.ts`).
   - Analytical terrain height + slope + trail distance math (`terrain.ts`), deterministic seeded thin-instanced vegetation (`vegetation.ts`), static `REFRESHRATE_RENDER_ONCE` shadow map, sky dome + fog + Echo spore particles (`atmosphere.ts`), and developer orbit camera with per-frame ground-clearance clamping.
   - Complete responsive Title Screen shell with Zustand settings bindings (`fogDensity`, `atmosphericEffects`, `cameraParallax`), modal Escape handling, keyboard menu navigation, and animated 2D foreground explorer overlay.

*(Note: Automated runtime browser/unit test suites were **not** executed because no Vitest or Playwright test files exist in the repository.)*

---

## 5. Missing Functionality (Target Game Gap Analysis)

### Target Scope Summary
- **Initial Release Target:** Territory 01 (*Verdant Reach*, 5 regions) + Territory 02 (*Ashen Highlands*, 5 regions) = **10 connected playable regions**.
- **Future Expansions:** *Frostfall Expanse*, *Sunken Sands*, *The Veiled Frontier*.
- **Target Genre Systems:** Third-person story-driven exploration, puzzles, survival, progression, and future co-op multiplayer.

### Current Status Matrix
| System | Current Status | Gap vs Target Release |
| --- | --- | --- |
| **Connected Open-World Regions** | Prototype of ~0.18 × 0.18 km portion of 1 region (Verdant Reach clearing) | Missing remaining 4 Verdant Reach regions, all 5 Ashen Highlands regions, biome definitions, region streaming/transitions, and world coordinate partitioning |
| **Character & Animation Systems** | Rejected `.blend` prototype only; **zero** runtime player model or controller | Missing approved sculpted/retopologized hero GLB, third-person movement controller (walk/run/sprint/jump/land/climb/interact), animation state machine, IK/foot grounding |
| **Camera System** | Developer `ArcRotateCamera` orbit cam only | Missing third-person chase/spring-arm camera, wall/terrain occlusion collision, aim/inspect camera states, smooth interaction framing |
| **Collision & Physics** | Analytical ground height clamping for camera only (`isPickable = false` on terrain/props) | Missing physics/collision engine (or Havok integration), terrain/structure/tree colliders, trigger volumes, slope limits |
| **Inventory & Equipment** | Informational placeholder modal on title screen | Missing item schema, stack/weight/slot rules, backpack UI, equip/use actions, world pickups |
| **Echo Core Abilities** | Visual emissive shapes + particle spores only | Missing Echo Pulse scan, resonance interaction, energy charge/cooldowns, shader feedback, ability progression |
| **Quest & Mission Systems** | None | Missing quest graph/state machine, dialogue/lore logs, objective markers, narrative triggers |
| **Puzzle & Key Progression** | Static decorative stone rune markers & tower plinth | Missing interactive switches, energy conduits, ancient keys/locks, gate/bridge state changes, puzzle persistence |
| **Crafting & Survival** | None | Missing resource gathering nodes, recipes, crafting stations, stamina/health/environmental hazards (critical for Ashen Highlands) |
| **World Map & Minimap** | None | Missing fog-of-war discovery, region map, minimap HUD, fast-travel/landmark beacons, compass |
| **Save & Load** | `hasSaveData: false` flag in Zustand only | Missing versioned save schema, localStorage/IndexedDB persistence, world state serialization (puzzles/chests/inventory/player transform), multi-slot management |
| **Main Menu & Loading Screens** | Title Screen V02 implemented (`Continue` disabled, `New Game` hides overlay) | Missing async region loading screen/progress bar, pause menu overlay (`Esc` currently dumps straight back to title without confirmation), keybindings/graphics/audio settings |
| **Audio & Cinematics** | None | Missing Web Audio / Babylon sound manager, ambient biome beds, SFX (footsteps, Echo pulse, UI), dynamic music, camera cutscene/timeline sequencer |
| **Automated Testing** | `vitest` & `@playwright/test` installed, zero tests written | Missing unit tests (terrain/save/inventory/quest logic) and browser E2E/WebGL smoke tests |
| **Future Co-op Multiplayer** | None (single mutable `WorldScene` & local Zustand store) | Missing authoritative vs client-replicated state separation, deterministic entity IDs, network transport abstraction, player replication |

---

## 6. Technical Risks

### 6.1 Performance Risks
- **Monolithic 7.94 MB Bundle (`index-DLAEwIOl.js`, `1,784.18 kB` gzipped):** `vite build` triggers the >500 kB chunk warning because `App.tsx -> GameViewport.tsx -> GameEngine.ts` eagerly imports `@babylonjs/core` and `@babylonjs/loaders`. Users must download and parse ~7.9 MB of 3D engine code just to see the 2D Title Screen.
- **High Vertex/Triangle Density Without LODs on Thin-Instanced Pines:** `environment_tree_pine_01.glb` has `7,020` triangles and `3` sub-meshes × `145` thin instances = **~1.018 million triangles** submitted with zero LODs or impostors, which will bottleneck mid-tier laptops once 5 Verdant Reach regions and additional foliage GLBs are populated.
- **Eager Full-Scene Initialization Behind Title Screen:** Launching the app immediately compiles shaders, builds `180×180` vertex buffers, fetches the `1.5 MB` pine GLB, and renders a shadow pass even while `TitleBackdrop` covers the canvas.
- **Static Shadow Map Coupling:** `ShadowGenerator` (`1024×1024`) uses `REFRESHRATE_RENDER_ONCE`. Adding a moving player character or dynamic objects will leave them without dynamic shadows unless split into static/dynamic shadow strategies or switched to cascaded shadows.
- **Title Screen Large Uncompressed Cutouts:** `public/assets/ui/` totals `~3.87 MB` (`explorer_title_character.png` is `1.66 MB` at `1001×1687`; `echoes_emblem.png` is `981 KB`). Combined with backdrop JPEG (`860 KB`), initial UI image payload is nearly `4 MB`.

### 6.2 Asset Pipeline Risks
- **Character Art Quality & Workflow Mismatch:** Pure procedural `bpy`/`bmesh` Python scripting (`build_explorer_character_v01.py`) failed quality review for realistic/stylized-realism protagonist anatomy, facial fidelity, and sculpted clothing folds. Relying solely on code-generated character geometry will repeat this rework risk.
- **Blender Material Calibration Mismatch:** `vegetation.ts` manually converts imported glTF `PBRMaterial`s to `StandardMaterial` with hardcoded boost multipliers (`Color3(1.75, 1.55, 1.35)`) to blend with vertex-colored greybox primitives. Scaling across 10 regions will create severe lighting inconsistency unless all environment assets standardize on PBR + IBL/environment lighting.
- **Stale Scripts & Backup Bloat:** Hardcoded `D:\blender.exe` references in both Python build scripts (actual path is `D:\Blender\blender.exe`), binary `.blend1` backup files tracked in git (`~5.86 MB`), unused rejected `explorer_character_v01.blend`/renders (`~8.9 MB`), and Vite starter assets clutter the repository.
- **Texture Optimization Missing:** Packed PNG textures inside `.glb`/`.blend` lack KTX2/Basis Universal GPU compression (`basisTextureLoader` is unused) and WebP/AVIF UI compression.

### 6.3 Architectural & Technical Blockers
- **`WorldScene.ts` Lifecycle & Disposal:** `landmarks.ts` has no `dispose()` method, and `WorldScene` holds hardcoded single-region `VERDANT_REACH_CONFIG`. Transitioning across 10 regions requires explicit scene/chunk unloading and asset container reference counting.
- **Title Screen vs Playing Camera Split:** Pressing `New Game` currently reveals a `titlePose` camera transitioning to a developer orbit camera — a blocker for true gameplay entry, which needs a real loading screen, player spawn, and third-person gameplay mode.
- **External Network Font Dependency:** `index.html` loads `Cinzel` and `Inter` from `fonts.googleapis.com`; offline play falls back abruptly to system `Georgia` / `Arial`.
- **Single-Player Coupled Scene Logic (Future Co-op Blocker):** Currently world queries, animations, and state live inside UI/rendering classes (`WorldScene`, `landmarks.ts`) rather than headless, simulation-separable TypeScript modules.

---

## 7. Recommended Architecture Improvements

1. **Lazy-Load the 3D Engine & Split Chunks (`vite.config.ts` / `App.tsx`):**
   - Lazy-import `GameViewport` / Babylon runtime only when starting a game (or after the title UI finishes painting), paired with manual Vite/Rolldown chunking for `@babylonjs/core` and `@babylonjs/loaders` and an explicit loading screen overlay.
2. **Adopt a Territory / Region Streaming Architecture:**
   - Replace hardcoded `VERDANT_REACH_CONFIG` singleton instantiation in `WorldScene` with a `RegionRegistry` and `RegionSceneController` supporting Territory -> Region descriptors (`Verdant Reach` 1–5, `Ashen Highlands` 1–5), clean `dispose()` symmetry across terrain, vegetation, landmarks, lights, and `AssetContainer` caches.
3. **Separate Simulation / Core Gameplay Systems from Rendering & React:**
   - Create headless TypeScript domain modules under `src/game/systems/` (Input, PlayerController, Collision/Physics, Inventory, EchoCore, Quest, Crafting, SaveSystem, Audio) driving Babylon presentation adapters. Keep simulation state serializable for Save/Load and testable in Vitest without WebGL; avoid tight React-to-Babylon coupling so future co-op replication can hook cleanly into state/actions.
4. **Standardize PBR Lighting & LOD Asset Pipeline:**
   - Migrate terrain/props/landmarks to unified PBR materials with subtle environment reflection/IBL instead of per-asset `StandardMaterial` color hacks.
   - Require 2–3 LOD levels (or billboard impostors at distance) plus Havok/simplified collision shapes in Blender GLB exports, update script headers/paths to resolve `BLENDER_BIN` via env var or PATH fallback (`D:\Blender\blender.exe`), and move to compressed WebP UI sprites + KTX2 textures later in optimization.
5. **Clean Up Documentation, Template Leftovers & Test Baseline:**
   - Archive or clean unused Vite starter files (`src/App.css`, `src/assets/*`, `public/icons.svg`, root `README.md`) and `.blend1` backups via `.gitignore`.
   - Sync `docs/ASSET_CREDITS.md`, `docs/title-screen-v02-plan.md`, and `docs/environment-prototype.md` with reality.
   - Add `vitest` unit tests (terrain math, store/settings, save/inventory schemas) and a `@playwright/test` smoke test (`vite build` + title screen + enter world + zero console errors).

---

## 8. Recommended Next Development Task

**Next Task: Milestone 1 — Core Runtime Foundation (Code-Split Loading Flow, Test Harness & Region/Character Architecture Prep)**  
Specifically, before building quests, inventory, or Region 02, execute one focused foundational slice:
1. **Refactor engine initialization & loading flow:** Code-split/lazy-load the Babylon.js viewport behind a proper lightweight loading state when clicking **New Game**, add a real in-game Pause overlay (`Esc` instead of immediately dropping back to Title), and add symmetric `dispose()` support to `landmarks.ts` + scene teardown.
2. **Establish automated verification (`vitest` + `@playwright/test`):** Add a `"test"` script in `package.json`, unit tests for `sampleTerrainHeight`, `sampleTrailDistance`, and `gameStore`, and a headless Playwright E2E smoke test verifying title screen rendering, `New Game` entry, and clean WebGL disposal.
3. **Lock down the Explorer 3D character production pipeline separately:** Because procedural `bmesh` scripting cannot match the approved sculpted character art (`explorer_title_character.png`), decide on the production pipeline (dedicated artist sculpt/retopo in Blender, curated licensed rigged base mesh customized in Blender, or external high-detail generation refined/rigged in Blender) **before** implementing the third-person player controller and camera rig immediately afterward.
