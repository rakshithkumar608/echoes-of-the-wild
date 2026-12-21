import { Compass, KeyRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { useGameStore } from "../../state/gameStore";
import TitleModals from "../title/TitleModals";

type MenuItemId = "continue" | "new-game" | "load" | "settings" | "credits" | "exit";

interface MenuItemConfig {
  readonly id: MenuItemId;
  readonly label: string;
  readonly subtitle?: string;
  readonly indexCode: string;
}

interface SkyBirdConfig {
  readonly top: string;
  readonly scale: number;
  readonly duration: string;
  readonly delay: string;
  readonly flapSpeed: string;
}

const SKY_BIRDS: readonly SkyBirdConfig[] = [
  { top: "14%", scale: 0.72, duration: "26s", delay: "-4s", flapSpeed: "1.1s" },
  { top: "17.5%", scale: 0.56, duration: "31s", delay: "-13s", flapSpeed: "1.35s" },
  { top: "12%", scale: 0.45, duration: "35s", delay: "-22s", flapSpeed: "1.5s" },
  { top: "21%", scale: 0.62, duration: "28s", delay: "-9s", flapSpeed: "1.22s" },
  { top: "16%", scale: 0.38, duration: "39s", delay: "-18s", flapSpeed: "1.6s" },
] as const;

interface AmbientSpore {
  readonly left: string;
  readonly top: string;
  readonly size: number;
  readonly duration: string;
  readonly delay: string;
  readonly variant: "cyan" | "gold";
}

const AMBIENT_SPORES: readonly AmbientSpore[] = [
  { left: "14%", top: "30%", size: 3, duration: "7.5s", delay: "0s", variant: "cyan" },
  { left: "22%", top: "24%", size: 2.5, duration: "9s", delay: "-2s", variant: "cyan" },
  { left: "44%", top: "48%", size: 3.5, duration: "8.2s", delay: "-3s", variant: "cyan" },
  { left: "58%", top: "11%", size: 3, duration: "6.8s", delay: "-1s", variant: "cyan" },
  { left: "63%", top: "16%", size: 2.5, duration: "8.6s", delay: "-4s", variant: "cyan" },
  { left: "69%", top: "22%", size: 3.5, duration: "7.2s", delay: "-2.4s", variant: "cyan" },
  { left: "73%", top: "13%", size: 2.5, duration: "9.4s", delay: "-5s", variant: "cyan" },
  { left: "66%", top: "31%", size: 3, duration: "6.6s", delay: "-1.8s", variant: "cyan" },
  { left: "80%", top: "56%", size: 3, duration: "8.8s", delay: "-3.6s", variant: "cyan" },
  { left: "51%", top: "62%", size: 2.5, duration: "10s", delay: "-6s", variant: "gold" },
  { left: "47%", top: "34%", size: 2.5, duration: "9.2s", delay: "-2.2s", variant: "gold" },
  { left: "77%", top: "36%", size: 3, duration: "8.4s", delay: "-4.5s", variant: "gold" },
] as const;

export default function MainMenuScreen() {
  const hasSaveData = useGameStore((s) => s.hasSaveData);
  const playerProfile = useGameStore((s) => s.playerProfile);
  const continueSession = useGameStore((s) => s.continueSession);
  const openModal = useGameStore((s) => s.openModal);
  const activeModal = useGameStore((s) => s.activeModal);
  const cameraParallax = useGameStore((s) => s.settings.cameraParallax);
  const atmosphericEffects = useGameStore((s) => s.settings.atmosphericEffects);

  const menuItems = useMemo<readonly MenuItemConfig[]>(() => {
    const base: Array<{ id: MenuItemId; label: string; subtitle?: string }> = [];
    if (hasSaveData && playerProfile) {
      base.push({
        id: "continue",
        label: "Continue",
        subtitle: `Explorer: ${playerProfile.explorerName}`,
      });
    }
    base.push(
      { id: "new-game", label: "New Game" },
      { id: "load", label: "Load Game" },
      { id: "settings", label: "Settings" },
      { id: "credits", label: "Credits" },
      { id: "exit", label: "Exit" }
    );
    return base.map((item, idx) => ({
      ...item,
      indexCode: String(idx + 1).padStart(2, "0"),
    }));
  }, [hasSaveData, playerProfile]);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const safeIndex = Math.min(selectedIndex, menuItems.length - 1);

  const activateMenuItem = useCallback(
    (id: MenuItemId) => {
      switch (id) {
        case "continue":
          continueSession();
          break;
        case "new-game":
          openModal("profile");
          break;
        case "load":
          openModal("load");
          break;
        case "settings":
          openModal("settings");
          break;
        case "credits":
          openModal("credits");
          break;
        case "exit":
          openModal("quit");
          break;
      }
    },
    [continueSession, openModal]
  );

  // Subtle mouse-driven parallax drift
  useEffect(() => {
    if (!cameraParallax) return;

    const handleMove = (event: MouseEvent) => {
      const nx = (event.clientX / window.innerWidth - 0.5) * 2;
      const ny = (event.clientY / window.innerHeight - 0.5) * 2;
      setParallax({ x: nx, y: ny });
    };

    window.addEventListener("mousemove", handleMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMove);
  }, [cameraParallax]);

  // Keyboard navigation matching game footer hints (Up/Down/W/S, Enter, Esc)
  useEffect(() => {
    if (activeModal !== "none") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown" || event.key === "s" || event.key === "S") {
        event.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % menuItems.length);
      } else if (
        event.key === "ArrowUp" ||
        event.key === "w" ||
        event.key === "W"
      ) {
        event.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + menuItems.length) % menuItems.length);
      } else if (event.key === "Enter") {
        event.preventDefault();
        activateMenuItem(menuItems[safeIndex].id);
      } else if (event.key === "Escape") {
        event.preventDefault();
        openModal("quit");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeModal, menuItems, safeIndex, activateMenuItem, openModal]);

  const bgShiftStyle: CSSProperties = cameraParallax
    ? {
        transform: `translate3d(${(-parallax.x * 10).toFixed(2)}px, ${(-parallax.y * 6).toFixed(2)}px, 0) scale(1.035)`,
      }
    : { transform: "scale(1.035)" };

  const charShiftStyle: CSSProperties | undefined = cameraParallax
    ? {
        transform: `translate3d(${(parallax.x * 5).toFixed(2)}px, ${(parallax.y * 2).toFixed(2)}px, 0)`,
      }
    : undefined;

  return (
    <section
      className="menu-screen"
      aria-label="Echoes of the Wild Main Menu"
      data-menu-selected={menuItems[safeIndex].id}
    >
      {/* Layer 1: Living Verdant Reach Background + Sky Whale/Bird/Tower Animations */}
      <div className="menu-backdrop-wrap" style={bgShiftStyle} aria-hidden="true">
        <img
          src="/assets/ui/menu_background_verdant.webp"
          alt=""
          className="menu-backdrop-img"
          draggable={false}
        />

        {/* Animated ethereal cyan energy shimmer drifting across the sky whale/dolphin */}
        <div className="menu-sky-whale-aura" />
        <div className="menu-sky-whale-wake" />

        {/* Subtle glowing wing aura pulsing along the soaring bird */}
        <div className="menu-sky-bird-glow" />

        {/* Pulsing Resonance Tower cyan beacon */}
        <div className="menu-tower-beacon" />

        {/* Gracefully gliding animated distant birds soaring past the whale & tower */}
        {atmosphericEffects && (
          <div className="menu-sky-birds-layer">
            {SKY_BIRDS.map((bird, idx) => (
              <div
                key={idx}
                className="menu-gliding-bird"
                style={
                  {
                    top: bird.top,
                    "--bird-scale": bird.scale,
                    "--bird-duration": bird.duration,
                    "--bird-delay": bird.delay,
                    "--bird-flap": bird.flapSpeed,
                  } as CSSProperties
                }
              >
                <svg viewBox="0 0 40 16" className="menu-bird-svg">
                  <path
                    className="menu-bird-wing-l"
                    d="M20 9 C14 2, 7 2, 1 7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <path
                    className="menu-bird-wing-r"
                    d="M20 9 C26 2, 33 2, 39 7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            ))}
          </div>
        )}

        {/* Drifting low valley fog sweeping past waterfalls */}
        {atmosphericEffects && (
          <>
            <div className="menu-fog-band menu-fog-a" />
            <div className="menu-fog-band menu-fog-b" />
          </>
        )}
      </div>

      {/* Layer 2: Cinematic left shading vignette for crisp logo & menu contrast */}
      <div className="menu-vignette" aria-hidden="true" />

      {/* Layer 3: Floating cyan Echo spores & golden sunlight motes */}
      {atmosphericEffects && (
        <div className="menu-spores-layer" aria-hidden="true">
          {AMBIENT_SPORES.map((sp, idx) => (
            <span
              key={idx}
              className={`menu-spore menu-spore-${sp.variant}`}
              style={{
                left: sp.left,
                top: sp.top,
                width: `${sp.size}px`,
                height: `${sp.size}px`,
                animationDuration: sp.duration,
                animationDelay: sp.delay,
              }}
            />
          ))}
        </div>
      )}

      {/* Layer 4: Foreground Explorer Character standing on the stone ledge */}
      <div className="menu-explorer-stage" style={charShiftStyle} aria-hidden="true">
        <span className="menu-explorer-shadow" />
        <div className="menu-explorer-breathe">
          <img
            src="/assets/ui/menu_explorer_back.png"
            alt=""
            className="menu-explorer-img"
            draggable={false}
          />
          {/* Synchronized pulsing cyan Echo Core glow on backpack & left wrist */}
          <span className="menu-echo-core-glow menu-core-backpack" />
          <span className="menu-echo-core-glow menu-core-wrist" />
        </div>
      </div>

      {/* Layer 5: Left Animated Logo & Stylish Adventure Game Menu */}
      <div className="menu-left-column">
        <header className="menu-logo-block">
          <div className="menu-logo-frame">
            <span className="menu-logo-compass-halo" aria-hidden="true" />
            <img
              src="/assets/ui/menu_logo_echoes.png"
              alt="ECHOES OF THE WILD"
              className="menu-logo-img"
              draggable={false}
            />
            <span className="menu-logo-shimmer" aria-hidden="true" />
          </div>
          <div className="menu-logo-region">
            <span className="menu-region-line" aria-hidden="true" />
            <span>VERDANT REACH</span>
            <span className="menu-region-line" aria-hidden="true" />
          </div>
        </header>

        <nav className="menu-nav" aria-label="Main Menu Navigation">
          <div className="menu-vertical-rail" aria-hidden="true" />
          <ul className="menu-list">
            {menuItems.map((item, idx) => {
              const isSelected = idx === safeIndex;
              return (
                <li key={item.id} className="menu-list-item">
                  <button
                    type="button"
                    className={`menu-btn ${isSelected ? "is-active" : ""}`}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onFocus={() => setSelectedIndex(idx)}
                    onClick={() => activateMenuItem(item.id)}
                  >
                    <span className="menu-btn-marker" aria-hidden="true" />
                    <span className="menu-btn-text-group">
                      <span className="menu-btn-label">{item.label}</span>
                      {item.subtitle && (
                        <span className="menu-btn-subtitle">{item.subtitle}</span>
                      )}
                    </span>
                    <span className="menu-btn-index" aria-hidden="true">
                      {item.indexCode}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {/* Layer 6: Bottom Build Info & Keycap Hints */}
      <footer className="menu-footer">
        <div className="menu-footer-left">
          <Compass className="menu-footer-compass" size={26} strokeWidth={1.35} aria-hidden />
          <div className="menu-footer-meta">
            <span className="menu-footer-version">v1.0.4 &nbsp;|&nbsp; BUILD 2405.17</span>
            <span className="menu-footer-quote">
              The wild remembers. Listen closely.
            </span>
          </div>
        </div>

        <div className="menu-footer-right" aria-label="Keyboard hints">
          <span className="menu-hint">
            <KeyRound size={13} strokeWidth={1.6} aria-hidden />
            <kbd className="menu-kbd">Enter</kbd>
            <span>Select</span>
          </span>
          <span className="menu-hint-sep" aria-hidden="true">
            |
          </span>
          <span className="menu-hint">
            <kbd className="menu-kbd">Esc</kbd>
            <span>Exit</span>
          </span>
        </div>
      </footer>

      {/* Shared interactive modals (Load Game, Settings, Credits, Exit) */}
      <TitleModals />
    </section>
  );
}
