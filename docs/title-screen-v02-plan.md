# Title Screen Redesign V02 — Design & Implementation Plan

## 1. Current State Inspection Summary
- **Title UI & Assets (`public/assets/ui/`):**
  - `echoes_emblem.png` (`981,190` B, transparent PNG)
  - `echoes_wordmark.png` (`367,356` B, transparent PNG)
  - `title_background_verdant_reach.jpg` (`860,295` B, valley/waterfalls/ruins/tower concept)
- **3D Environment Assets (`public/assets/models/`):**
  - `environment_tree_pine_01.glb` (`1,497,708` B, integrated in `WorldScene`)
- **Character Assets (`assets/characters/explorer/`):**
  - `assets/characters/explorer/models/explorer_character_v01.blend` (`129,636` B) — **primitive 14-mesh cube/sphere blockout only** (0 materials, 0 armature, 0 animations).
  - `public/assets/models/character_explorer_v01.glb` — **missing (not yet produced)**.

## 2. Required Asset List
| Asset | Status | Purpose |
| --- | --- | --- |
| `public/assets/ui/echoes_emblem.png` | Present | Separate transparent astrolabe & cyan crystal emblem |
| `public/assets/ui/echoes_wordmark.png` | Present | Separate transparent `"ECHOES OF THE WILD"` wordmark |
| `public/assets/ui/title_background_verdant_reach.jpg` | Present | Approved Verdant Reach valley/tower backdrop |
| `public/assets/models/character_explorer_v01.glb` | **Missing** | Rigged & animated 3D male explorer (olive jacket, dark trousers, boots, backpack, cyan wrist Echo Core) for the independent `TitleCharacterStage` Babylon.js layer |

## 3. Missing Dependencies & Honest Blockers
- **Explorer 3D Character (`character_explorer_v01.glb`):** No production-ready 3D character GLB exists yet. Per project rules, the primitive blockout in `explorer_character_v01.blend` is **not** treated as final, and **no fake 2D character** is baked into the background. `TitleCharacterStage.tsx` is wired to load `/assets/models/character_explorer_v01.glb` cleanly once created (verifying GLB content-type before initializing Babylon.js so zero errors or wasted contexts occur while absent). **The character requirement remains incomplete until `character_explorer_v01.glb` is produced and integrated.**
- **Audio System:** No audio engine or soundtracks exist yet, so no fake mute/audio toggle is exposed.

## 4. Files Modified / Created for V02
- `src/components/title/TitleCharacterStage.tsx` *(new)* — Independent transparent Babylon.js character showcase layer for `/assets/models/character_explorer_v01.glb` (3/4-back view facing the Resonance Tower, golden rim light, `Idle` animation, Stage 3 fade-in).
- `src/components/title/GameLogo.tsx` — Masked cyan emblem sheen, wordmark shimmer, crystal glow pulse, and orbiting energy particles.
- `src/components/title/TitleMenu.tsx` — Refined translucent menu rows with chamfered cyan active banner (removing heavy unselected rectangles), consistent icons, and staggered entrance delays.
- `src/components/title/TitleBackdrop.tsx` — Slow organic drift + mouse parallax, synced Resonance Tower cyan energy pulse, and drifting valley mist layers.
- `src/components/title/AtmosphericOverlay.tsx` — Soft floating Echo spores and golden-hour lighting scrim.
- `src/components/title/TitleFooter.tsx` — Refined cyan diamond filigree motto ornament and `v0.1.0` badge.
- `src/components/title/TitleScreen.tsx` — Orchestrates the 5-stage startup entrance sequence and optional real Fullscreen toggle.
- `src/styles/title.css` — V02 typography, non-rectangular menu styling, masked emblem/wordmark shimmer keyframes, mist/tower animations, and `prefers-reduced-motion` support.
