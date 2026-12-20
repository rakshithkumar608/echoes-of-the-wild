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
      {/* Subtle dark gradient scrim on the left so logo and menu remain crisp */}
      {screenMode === "title" && <div className="atmospheric-scrim" />}

      {/* Soft cinematic edge vignette & warm horizon light */}
      {atmosphericEffects && (
        <>
          <div className="atmospheric-vignette" />
          <div className="atmospheric-sun-glow" />
          {screenMode === "title" && (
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
          )}
        </>
      )}
    </div>
  );
}
