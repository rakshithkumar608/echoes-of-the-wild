<div align="center">
  <img src="./public/assets/ui/menu_logo_echoes.png" alt="ECHOES OF THE WILD" width="460" />

  <h3><em>EXPLORE &bull; DISCOVER &bull; UNCOVER</em></h3>

  <p>
    An atmospheric, story-driven 3D open-world adventure game built with
    <strong>Babylon.js</strong>, <strong>React</strong>, <strong>TypeScript</strong>,
    <strong>Vite</strong>, and <strong>Zustand</strong>.
  </p>
</div>

---

## Overview

**ECHOES OF THE WILD** places you in the boots of an expedition explorer investigating an abandoned, overgrown archipelago shaped by an ancient civilization and mysterious cyan **Echo** energy. Beginning in **Verdant Reach**—a lush valley of misty waterfalls, sunken stone arches, and the towering **Resonance Tower**—you uncover dormant Echo fragments, awaken ancient mechanisms, and piece together what happened to the island.

---

## How the Game Flows

The application transitions cleanly through four connected stages managed by [gameStore.ts](./src/state/gameStore.ts) and [App.tsx](./src/App.tsx):

```text
1. Splash Screen (title)
      │  Cinematic valley reveal, logo shimmer, floating Echo fragments & explorer
      ▼
2. Resonance Portal Loading Screen (loading)
      │  Driven by real Babylon.js SceneLoader & WebGL shader readiness (0% → 100%)
      │  Holds at 100% (30s) or continues immediately on click
      ▼
3. Main Menu (menu)
      │  Profile-gated progression:
      │   • Fresh visitor → "New Game" → Character Selection & Customization
      │   • Returning explorer → "Continue" unlocked with saved profile
      ▼
4. Character Selection & Customization (Planned)
      │  01 Select Character (Explorer, Attributes, Echo Core)
      │  02 Customize (Suit, Backpack, Gloves, Boots, Jacket Colour)
      │  03 Begin Journey
      ▼
5. Verdant Reach 3D World (playing)
         Babylon.js 180m × 180m terrain, coastal pine GLB instances,
         Resonance Tower prototype & orbit inspection camera (Esc → Menu)
```

---

## Visual Showcase



---

### 1. Resonance Portal Loading Screen
> Multi-layered ancient stone chamber with counter-rotating golden runic rings, pulsing turquoise portal core, floating chamber embers, and a compact cyan progress bar wired directly to Babylon.js asset loading.

![Loading Screen](./docs/images/loading_screen.png)

---

### 2. Main Menu
> Living Verdant Reach backdrop with drifting valley fog, soaring sky wildlife, pulsing Echo Core gear on the explorer, keyboard-navigable menu (`↑/↓`, `Enter`, `Esc`), and `localStorage`-backed Explorer Profile creation (`New Game` → `Create Explorer Profile` → `Continue`).

![Main Menu](./docs/images/main_menu.png)

---

### 3. Character Selection (`01 SELECT CHARACTER`)
> Choose your expedition explorer (such as **Elias Vance — Pathfinder**, **Mara Kai**, **Jonah Reyes**, **Sora Lin**, **Tomas Kane**, **Nia Solen**, or **Rhea Cho**), inspect their attributes (`Health`, `Stamina`, `Agility`, `Intellect`, `Survival`) and **Echo Core** ability, and preview outfit presets before entering Verdant Reach.

![Character Selection](./docs/images/character_selection.webp)

---

### 4. Character Customization (`02 CUSTOMIZE`)
> Customize your chosen explorer's **Suit**, **Backpack**, **Gloves**, **Boots**, **Jacket Colour**, and **Echo Core** with live attribute previews before confirming your journey.

![Character Customization](./docs/images/character_customization.webp)

---

### Artwork & Character Concept Highlights

| Valley Backdrop (`Verdant Reach`) | Explorer (`Echo Core` Gear) |
| :---: | :---: |
| ![Verdant Reach Backdrop](./public/assets/ui/menu_background_verdant.webp) | ![Explorer Back View](./public/assets/ui/menu_explorer_back.png) |

---

## Planned Game Progression & Systems

- **Territories & Regions**
  - **Territory 01 — Verdant Reach** *(current 3D prototype)*: Lush forest valley, ancient stone ruins, waterfalls, and the Resonance Tower.
  - **Future Territories**: *Ashen Highlands*, *Frostfall Expanse*, *Sunken Sands*, and *The Veiled Frontier*.
- **Core Gameplay Pillars**
  - **Exploration & Traversal**: Third-person explorer movement, climbing, and interconnected open-world regions.
  - **Echo Core Abilities**: Wrist-mounted and backpack Echo Core resonance pulses to activate ancient runes, portals, and tower mechanisms.
  - **Puzzles, Crafting & Survival**: Environmental rune puzzles, resource gathering, inventory/equipment, and save/load progression.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **3D Engine** | `@babylonjs/core` & `@babylonjs/loaders` (`^9.40.0`) |
| **Frontend UI** | React `19`, TypeScript `~6.0`, Vite `8` |
| **State Management** | Zustand `^5.1.0` |
| **Icons** | `lucide-react` |
| **3D Asset Pipeline** | Blender `5.3.1` → GLB (`public/assets/models/`) |
| **Testing & Tooling** | Vitest, Playwright, ESLint |

---

## Getting Started

### Prerequisites
- **Node.js** (v20+ recommended)
- **npm**

### Install & Run Locally

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

### Direct Screen Previews (Query Parameters)
During development you can jump directly to any screen:
- Splash Screen (default): `http://localhost:5173/`
- Loading Screen: `http://localhost:5173/?screen=loading`
- Main Menu: `http://localhost:5173/?screen=menu`
- 3D World Prototype: `http://localhost:5173/?screen=playing`

### Build & Lint

```bash
# Type-check and build production bundle
npm run build

# Run ESLint
npm run lint
```

---

## Project Structure

```text
echoes-of-the-wild/
├── docs/
│   ├── images/                     # Verified screenshots used in README
│   ├── ASSET_CREDITS.md            # Asset provenance & licenses
│   ├── environment-prototype.md    # Verdant Reach 3D prototype notes
│   ├── PROJECT_PRODUCTION_AUDIT.md # Full technical & asset audit
│   └── title-screen-v02-plan.md    # Title & UI design notes
├── public/assets/
│   ├── models/                     # Runtime GLB 3D models (e.g. environment_tree_pine_01.glb)
│   └── ui/                         # Splash, Loading & Main Menu artwork layers
├── src/
│   ├── components/
│   │   ├── loading/                # Resonance Portal Loading Screen layers
│   │   ├── menu/                   # Main Menu screen & animations
│   │   ├── title/                  # Splash Screen & shared modals (Profile, Load, Settings, Credits, Exit)
│   │   └── GameViewport.tsx        # Babylon.js canvas lifecycle wrapper
│   ├── game/
│   │   ├── core/GameEngine.ts      # Engine lifecycle, render loop & resize handling
│   │   ├── scenes/WorldScene.ts    # Verdant Reach 3D scene & asset loading
│   │   └── world/                  # Terrain, atmosphere, vegetation, landmarks & manifest
│   ├── state/gameStore.ts          # Screen routing, loading state, settings & localStorage profile
│   └── styles/                     # Screen-specific stylesheets (game, title, loading, menu)
└── package.json
```

---

## Documentation

- [Environment Prototype Guide](./docs/environment-prototype.md)
- [Project Production Audit](./docs/PROJECT_PRODUCTION_AUDIT.md)
- [Asset Credits](./docs/ASSET_CREDITS.md)
