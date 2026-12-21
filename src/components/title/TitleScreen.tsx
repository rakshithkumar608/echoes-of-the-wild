import { useEffect, useState } from "react";
import GameLogo from "./GameLogo";
import TitleCharacterStage from "./TitleCharacterStage";
import TitleFooter from "./TitleFooter";

export const SPLASH_INTRO_DURATION_MS = 2200;

export interface TitleScreenProps {
  /**
   * Transition hook invoked once the Splash Screen reveal animations finish.
   * Reserved for wiring Screen 02 (Loading Screen) in the next phase.
   */
  readonly onSplashComplete?: () => void;
}

export default function TitleScreen({ onSplashComplete }: TitleScreenProps) {
  const [isIntroComplete, setIsIntroComplete] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const delayMs = prefersReducedMotion ? 0 : SPLASH_INTRO_DURATION_MS;
    const timer = window.setTimeout(() => {
      setIsIntroComplete(true);
      onSplashComplete?.();
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [onSplashComplete]);

  return (
    <section
      className="title-screen splash-screen"
      aria-label="Echoes of the Wild Splash Screen"
      data-splash-ready={isIntroComplete ? "true" : "false"}
    >
      {/* Opening fade-in from pure black */}
      <div className="splash-black-curtain" aria-hidden="true" />

      <TitleCharacterStage />

      <div className="title-shell splash-shell">
        <div className="splash-logo-slot">
          <GameLogo />
        </div>
      </div>

      <TitleFooter />
    </section>
  );
}
