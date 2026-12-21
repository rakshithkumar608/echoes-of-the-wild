export interface RunicPortalProps {
  readonly isCompleting: boolean;
}

/**
 * Unbroken precision SVG & CSS animated light overlays aligned onto the intact
 * painted Resonance Portal artwork so zero gears, runes, or arcs are sliced:
 * - Outer track sheen: clockwise, 90s mechanical easing
 * - Middle track sheen: counter-clockwise, 60s + stationary top-zenith gold bloom
 * - Inner track sheen: clockwise, 40s
 * - Center turquoise core: 3s breathing pulse, CCW vortex swirl, ~7s gentle flare
 */
export default function RunicPortal({ isCompleting }: RunicPortalProps) {
  return (
    <div
      className={`portal-above-floor ${isCompleting ? "is-completing" : ""}`}
      aria-hidden="true"
    >
      <div className="runic-portal">
        {/* Outer ring luminous traveling arcs — clockwise, 90s mechanical easing */}
        <svg className="portal-overlay-svg portal-ring-outer" viewBox="0 0 1000 1000">
          <defs>
            <linearGradient id="outerArcGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffe59b" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#f5be52" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#69f2ff" stopOpacity="0.65" />
            </linearGradient>
          </defs>
          <circle
            cx="500"
            cy="500"
            r="468"
            fill="none"
            stroke="url(#outerArcGold)"
            strokeWidth="3.2"
            strokeDasharray="110 185 45 210"
            strokeLinecap="round"
            opacity="0.72"
          />
          <circle
            cx="500"
            cy="500"
            r="446"
            fill="none"
            stroke="#5ceeff"
            strokeWidth="1.8"
            strokeDasharray="60 220 95 260"
            strokeLinecap="round"
            opacity="0.48"
          />
        </svg>

        {/* Middle runic track traveling glow — counter-clockwise, 60s */}
        <svg className="portal-overlay-svg portal-ring-middle" viewBox="0 0 1000 1000">
          <defs>
            <linearGradient id="midArcGlow" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#70f5ff" stopOpacity="0.82" />
              <stop offset="55%" stopColor="#ffe08d" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#56e9ff" stopOpacity="0.78" />
            </linearGradient>
          </defs>
          <circle
            cx="500"
            cy="500"
            r="300"
            fill="none"
            stroke="url(#midArcGlow)"
            strokeWidth="2.8"
            strokeDasharray="72 130 50 155"
            strokeLinecap="round"
            opacity="0.68"
          />
          <circle
            cx="500"
            cy="500"
            r="272"
            fill="none"
            stroke="#ffe394"
            strokeWidth="1.6"
            strokeDasharray="34 110 62 125"
            strokeLinecap="round"
            opacity="0.52"
          />
        </svg>

        {/* Stationary top-zenith golden light bloom illuminating runes as they glow */}
        <div className="portal-top-rune-bloom" />

        {/* Inner ring luminous sweep — clockwise, 40s */}
        <svg className="portal-overlay-svg portal-ring-inner" viewBox="0 0 1000 1000">
          <circle
            cx="500"
            cy="500"
            r="146"
            fill="none"
            stroke="#7ef8ff"
            strokeWidth="2.4"
            strokeDasharray="48 92 32 88"
            strokeLinecap="round"
            opacity="0.78"
          />
          <circle
            cx="500"
            cy="500"
            r="122"
            fill="none"
            stroke="#ffe599"
            strokeWidth="1.8"
            strokeDasharray="24 68 42 74"
            strokeLinecap="round"
            opacity="0.65"
          />
        </svg>

        {/* Center turquoise portal core — 3s breathing pulse, CCW vortex, ~7s gentle flare */}
        <div className="portal-core-container">
          <div className="portal-core-pulse">
            <div className="portal-core-vortex" />
            <div className="portal-core-flare" />
          </div>
        </div>
      </div>
    </div>
  );
}
