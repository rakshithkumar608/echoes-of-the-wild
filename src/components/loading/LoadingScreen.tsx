import { useCallback, useEffect, useRef, useState } from "react";
import ExplorerSilhouette from "./ExplorerSilhouette";
import FireLoadingPathway from "./FireLoadingPathway";
import PortalChamber from "./PortalChamber";
import PortalParticlesCanvas from "./PortalParticlesCanvas";
import RunicPortal from "./RunicPortal";

const GAMEPLAY_TIPS: readonly string[] = [
  "The Resonance Tower reacts to dormant Echo fragments scattered across Verdant Reach.",
  "Follow ancient stone waystones along forest trails when mist thickens over the valley.",
  "Watch for cyan crystal veins embedded in ruined walls to uncover forgotten passages.",
  "Your wrist Echo Core resonates more strongly as you approach active ancient mechanisms.",
] as const;

export const LOADING_COMPLETION_HOLD_MS = 30_000;

export interface LoadingScreenProps {
  readonly progress: number;
  readonly label: string;
  readonly error: string | null;
  readonly onComplete?: () => void;
  readonly onRetry?: () => void;
}

/**
 * Reusable Phase 03 Resonance Portal Loading Screen.
 * Driven by real Babylon.js asset-loading progress (0..1); once 100% is reached,
 * holds for 30 seconds or continues immediately on user click.
 */
export default function LoadingScreen({
  progress,
  label,
  error,
  onComplete,
  onRetry,
}: LoadingScreenProps) {
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const percent = Math.round(clampedProgress * 100);

  const [tipIndex, setTipIndex] = useState(0);
  const [fadeOutArmed, setFadeOutArmed] = useState(false);
  const triggeredExitRef = useRef(false);

  const isCompleting = clampedProgress >= 1 && error === null;
  const isFadingOut = isCompleting && fadeOutArmed;

  const beginFadeOut = useCallback(() => {
    if (triggeredExitRef.current) return;
    triggeredExitRef.current = true;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    setFadeOutArmed(true);
    const fadeDuration = prefersReducedMotion ? 120 : 460;

    window.setTimeout(() => {
      setFadeOutArmed(false);
      onComplete?.();
    }, fadeDuration);
  }, [onComplete]);

  // Rotate exploration tips calmly
  useEffect(() => {
    const interval = window.setInterval(() => {
      setTipIndex((prev) => (prev + 1) % GAMEPLAY_TIPS.length);
    }, 5500);
    return () => window.clearInterval(interval);
  }, []);

  // Once real progress hits 100%, hold for 30 seconds before auto-continuing (unless clicked earlier)
  useEffect(() => {
    if (!isCompleting) {
      triggeredExitRef.current = false;
      return;
    }

    const holdTimer = window.setTimeout(() => {
      beginFadeOut();
    }, LOADING_COMPLETION_HOLD_MS);

    return () => {
      window.clearTimeout(holdTimer);
    };
  }, [isCompleting, beginFadeOut]);

  const handleContinueClick = () => {
    if (!isCompleting || isFadingOut) return;
    beginFadeOut();
  };

  return (
    <section
      className={`loading-screen ${isCompleting ? "is-completing" : ""} ${
        isFadingOut ? "is-fading-out" : ""
      }`}
      aria-label="Loading Screen"
      aria-busy={!isCompleting && error === null}
      data-loading-progress={percent}
      data-loading-error={error ? "true" : "false"}
      data-loading-ready={isCompleting ? "true" : "false"}
      onClick={handleContinueClick}
    >
      {/* Unified 16:9 Chamber Stage keeping backdrop, rotating rings, particles, explorer & floor circle locked */}
      <div className="loading-chamber-stage">
        <PortalChamber isCompleting={isCompleting} />
        <RunicPortal isCompleting={isCompleting} />
        <PortalParticlesCanvas isCompleting={isCompleting} />
        <ExplorerSilhouette isCompleting={isCompleting} />

        {/* Aligned Fire Loading Pathway, real percentage & tip inside the intact ornate frame */}
        <div className="loading-stage-hud">
          <span className="sr-only">LOADING</span>

          <div className="loading-stage-bar-slot">
            <FireLoadingPathway progress={clampedProgress} isCompleting={isCompleting} />
          </div>

          <div className="loading-stage-percent" aria-live="polite">
            {percent}%
          </div>

          {error ? (
            <div
              className="loading-error-banner loading-stage-error"
              role="alert"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="loading-error-text">{error}</span>
              {onRetry && (
                <button
                  type="button"
                  className="loading-retry-btn"
                  onClick={onRetry}
                >
                  Retry
                </button>
              )}
            </div>
          ) : (
            <div className="loading-stage-tip">
              <p className="loading-tip-copy">
                <span className="loading-tip-prefix">TIP</span>
                <span className="loading-tip-divider" aria-hidden="true">
                  |
                </span>
                <span>{GAMEPLAY_TIPS[tipIndex]}</span>
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Viewport-pinned corner status telemetry (real active Babylon asset label + region title) */}
      <div className="loading-corner-footer">
        <span className="loading-task-label">
          {isCompleting ? "Verdant Reach ready — Click anywhere to continue" : label}
        </span>
        <span className="loading-region-label">ECHOES OF THE WILD — VERDANT REACH</span>
      </div>
    </section>
  );
}
