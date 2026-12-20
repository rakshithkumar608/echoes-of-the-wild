import { useEffect, useRef } from "react";
import { useGameStore } from "../../state/gameStore";

interface CharacterMoteSpec {
  id: number;
  left: string;
  bottom: string;
  size: string;
  duration: string;
  delay: string;
}

const EXPLORER_MOTES: readonly CharacterMoteSpec[] = [
  { id: 0, left: "18%", bottom: "18%", size: "4px", duration: "6.8s", delay: "0.4s" },
  { id: 1, left: "74%", bottom: "26%", size: "5px", duration: "7.6s", delay: "1.9s" },
  { id: 2, left: "62%", bottom: "46%", size: "4px", duration: "6.2s", delay: "0.9s" },
  { id: 3, left: "86%", bottom: "22%", size: "3px", duration: "8.2s", delay: "2.7s" },
  { id: 4, left: "32%", bottom: "34%", size: "4px", duration: "7.1s", delay: "3.4s" },
  { id: 5, left: "54%", bottom: "14%", size: "5px", duration: "7.9s", delay: "1.2s" },
];

/**
 * Foreground Explorer showcase layer on the Title Screen.
 * Renders the isolated explorer artwork with pointer-depth parallax, subtle living
 * breathing/sway motion, golden sunrise rim shimmer, and pulsing Echo Core accents.
 */
export default function TitleCharacterStage() {
  const parallaxRef = useRef<HTMLDivElement>(null);
  const cameraParallax = useGameStore((s) => s.settings.cameraParallax);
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
      // Stronger foreground parallax than distant valley backdrop for 2.5D depth
      const tx = (-nx * 24).toFixed(2);
      const ty = (-ny * 12).toFixed(2);
      el.style.transform = `translate3d(${tx}px, ${ty}px, 0px)`;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, [cameraParallax]);

  return (
    <div className="title-character-stage" aria-hidden="true">
      <div ref={parallaxRef} className="title-character-parallax">
        <div className="title-character-enter">
          <div className="title-character-rig">
            <img
              src="/assets/ui/explorer_title_character.png"
              alt=""
              className="title-character-img"
              draggable={false}
            />

            {/* Subtle warm sunrise rim highlight masked cleanly to character silhouette */}
            {atmosphericEffects && (
              <div className="title-character-sun-rim" />
            )}

            {/* Pulsing cyan Echo energy accents aligned to backpack crest & right wrist */}
            {atmosphericEffects && (
              <>
                <span className="title-character-echo title-character-echo-backpack" />
                <span className="title-character-echo title-character-echo-wrist" />
              </>
            )}
          </div>

          {/* Rising cyan Echo motes drifting subtly around the explorer */}
          {atmosphericEffects && (
            <div className="title-character-motes">
              {EXPLORER_MOTES.map((mote) => (
                <span
                  key={mote.id}
                  className="title-character-mote"
                  style={{
                    left: mote.left,
                    bottom: mote.bottom,
                    width: mote.size,
                    height: mote.size,
                    animationDuration: mote.duration,
                    animationDelay: mote.delay,
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Soft valley mist veil blending the lower framing naturally into the overlook */}
      {atmosphericEffects && <div className="title-character-mist" />}
    </div>
  );
}
