import { useEffect, useRef } from "react";
import { useGameStore } from "../../state/gameStore";

export default function TitleBackdrop() {
  const parallaxRef = useRef<HTMLDivElement>(null);
  const cameraParallax = useGameStore((s) => s.settings.cameraParallax);
  const fogDensity = useGameStore((s) => s.settings.fogDensity);
  const atmosphericEffects = useGameStore((s) => s.settings.atmosphericEffects);

  useEffect(() => {
    const el = parallaxRef.current;
    if (!el) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!cameraParallax || prefersReducedMotion) {
      el.style.transform = "translate3d(0px, 0px, 0px)";
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (window.innerWidth <= 0 || window.innerHeight <= 0) return;
      const nx = (event.clientX / window.innerWidth) * 2 - 1;
      const ny = (event.clientY / window.innerHeight) * 2 - 1;
      const tx = (-nx * 14).toFixed(2);
      const ty = (-ny * 8).toFixed(2);
      el.style.transform = `translate3d(${tx}px, ${ty}px, 0px)`;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, [cameraParallax]);

  const mistOpacity = Math.max(0.32, Math.min(0.68, 0.28 + (fogDensity - 0.001) * 38));

  return (
    <div className="title-backdrop" aria-hidden="true">
      <div ref={parallaxRef} className="title-backdrop-parallax">
        <div
          className="title-backdrop-image"
          style={{
            backgroundImage: 'url("/assets/ui/title_background_verdant_reach.jpg")',
          }}
        >
          {/* Subtle Resonance Tower cyan energy pulse aligned with tower core */}
          {atmosphericEffects && <div className="title-tower-pulse" />}
        </div>
      </div>

      {/* Gentle drifting light valley mist & foreground wisps */}
      {atmosphericEffects && (
        <div
          className="title-valley-mist-wrap"
          style={{ opacity: mistOpacity }}
        >
          <div className="title-valley-mist title-valley-mist-a" />
          <div className="title-valley-mist title-valley-mist-b" />
          <div className="title-valley-mist title-valley-mist-c" />
        </div>
      )}
    </div>
  );
}
