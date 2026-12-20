# Asset Credits & Provenance

This file tracks all visual, 3D, font, and icon assets used in **ECHOES OF THE WILD**.

## Project-Authored & Generated Assets

| Asset | Location | Origin / Tool | Usage & Notes |
| --- | --- | --- | --- |
| Pine Tree 3D Model | `public/assets/models/environment_tree_pine_01.glb` | Project-authored procedural Blender Python script (`assets/environment/trees/scripts/build_environment_tree_pine_01.py`) executed in Blender 5.3.1 | Thin-instanced forest pine in Verdant Reach; textures generated procedurally via `numpy`. |
| Title Emblem | `public/assets/ui/echoes_emblem.png` | Generated via Antigravity Nano Banana (`image-generator`) from project art direction, alpha-extracted to transparent PNG | Original Echoes of the Wild ancient stone & cyan crystal astrolabe emblem. |
| Title Wordmark | `public/assets/ui/echoes_wordmark.png` | Generated via Antigravity Nano Banana (`image-generator`) from project typography prompt, alpha-extracted to transparent PNG | Separate `"ECHOES OF THE WILD"` sculpted serif wordmark asset. |
| Title Background Concept | `public/assets/ui/title_background_verdant_reach.jpg` | Generated via Antigravity Nano Banana (`image-generator`) from Region 01 Verdant Reach art direction | Stylized-realism valley/ruins/tower concept backdrop for the title screen (no 2D character art). |

## Third-Party Libraries, Icons & Fonts

| Resource | Source | License | Usage |
| --- | --- | --- | --- |
| Babylon.js (`@babylonjs/core`, `@babylonjs/loaders`) | https://www.babylonjs.com | Apache-2.0 | 3D WebGL/glTF rendering engine |
| Lucide Icons (`lucide-react`) | https://lucide.dev | ISC | UI navigation & modal icons |
| Cinzel & Inter Fonts | Google Fonts (`fonts.googleapis.com`) | SIL Open Font License (OFL 1.1) | Display & UI typography with local system fallbacks |
