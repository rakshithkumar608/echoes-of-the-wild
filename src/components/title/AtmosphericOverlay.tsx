import { useGameStore } from "../../state/gameStore";

const SPORE_PARTICLES = [
  { id: 0, left: "12%", top: "74%", delay: "0s", duration: "9s", size: 5 },
  { id: 1, left: "26%", top: "84%", delay: "1.4s", duration: "11s", size: 4 },
  { id: 2, left: "44%", top: "78%", delay: "2.8s", duration: "10s", size: 6 },
  { id: 3, left: "63%", top: "68%", delay: "0.7s", duration: "12s", size: 5 },
  { id: 4, left: "77%", top: "80%", delay: "3.5s", duration: "9.5s", size: 4 },
  { id: 5, left: "86%", top: "62%", delay: "1.9s", duration: "10.5s", size: 6 },
  { id: 6, left: "54%", top: "56%", delay: "4.1s", duration: "11.5s", size: 4 },
  { id: 7, left: "34%", top: "64%", delay: "2.2s", duration: "10s", size: 5 },
] as const;

const ECHO_CRYSTAL_FRAGMENTS = [
  { id: 0, left: "24%", top: "82%", size: 14, rot: -18, delay: "0.2s", duration: "12s" },
  { id: 1, left: "38%", top: "74%", size: 11, rot: 22, delay: "2.1s", duration: "14s" },
  { id: 2, left: "47%", top: "64%", size: 16, rot: -12, delay: "0.8s", duration: "11s" },
  { id: 3, left: "58%", top: "48%", size: 12, rot: 28, delay: "3.4s", duration: "13s" },
  { id: 4, left: "66%", top: "76%", size: 15, rot: -24, delay: "1.5s", duration: "12.5s" },
  { id: 5, left: "74%", top: "56%", size: 10, rot: 14, delay: "4.0s", duration: "14.5s" },
  { id: 6, left: "83%", top: "72%", size: 17, rot: 16, delay: "0.5s", duration: "13.5s" },
  { id: 7, left: "91%", top: "64%", size: 12, rot: -20, delay: "2.8s", duration: "11.5s" },
  { id: 8, left: "16%", top: "68%", size: 11, rot: 25, delay: "3.9s", duration: "13s" },
] as const;

export default function AtmosphericOverlay() {
  const screenMode = useGameStore((s) => s.screenMode);
  const atmosphericEffects = useGameStore((s) => s.settings.atmosphericEffects);

  return (
    <div
      className={`atmospheric-overlay ${
        screenMode === "title" ? "is-title" : "is-playing"
      }`}
      aria-hidden="true"
    >
      {/* Subtle dark gradient scrim on the left so logo remains legible */}
      {screenMode === "title" && <div className="atmospheric-scrim" />}

      {/* Soft cinematic edge vignette & warm horizon light */}
      {atmosphericEffects && (
        <>
          <div className="atmospheric-vignette" />
          <div className="atmospheric-sun-glow" />
          {screenMode === "title" && (
            <>
              <div className="atmospheric-spores">
                {SPORE_PARTICLES.map((p) => (
                  <span
                    key={p.id}
                    className="atmospheric-spore"
                    style={{
                      left: p.left,
                      top: p.top,
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      animationDelay: p.delay,
                      animationDuration: p.duration,
                    }}
                  />
                ))}
              </div>

              {/* Floating glowing blue Echo crystal fragments across the valley */}
              <div className="atmospheric-fragments">
                {ECHO_CRYSTAL_FRAGMENTS.map((frag) => (
                  <svg
                    key={frag.id}
                    className="atmospheric-fragment"
                    viewBox="0 0 24 36"
                    style={{
                      left: frag.left,
                      top: frag.top,
                      width: `${frag.size}px`,
                      height: `${Math.round(frag.size * 1.5)}px`,
                      animationDelay: frag.delay,
                      animationDuration: frag.duration,
                    }}
                  >
                    <polygon
                      points="12,1 22,14 12,35 2,14"
                      fill="rgba(48, 198, 255, 0.72)"
                      stroke="rgba(182, 248, 255, 0.94)"
                      strokeWidth="1.2"
                      transform={`rotate(${frag.rot} 12 18)`}
                    />
                    <polygon
                      points="12,3 17,14 12,31 7,14"
                      fill="rgba(176, 248, 255, 0.58)"
                      transform={`rotate(${frag.rot} 12 18)`}
                    />
                  </svg>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
