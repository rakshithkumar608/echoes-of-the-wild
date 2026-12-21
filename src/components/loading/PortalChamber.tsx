export interface PortalChamberProps {
  readonly isCompleting: boolean;
}

/**
 * Preserves the exact painted stone chamber, pillars, sconces, and magic floor circle
 * from the cleaned reference backdrop while layering independent atmospheric fog,
 * synchronized cyan core floor reflection, and corner vignette.
 */
export default function PortalChamber({ isCompleting }: PortalChamberProps) {
  return (
    <div
      className={`portal-chamber ${isCompleting ? "is-completing" : ""}`}
      aria-hidden="true"
    >
      {/* Cleaned painted ancient stone chamber backdrop (baked text/fire removed) */}
      <img
        src="/assets/ui/loading_chamber_backdrop.jpg"
        alt=""
        className="chamber-backdrop-img"
        draggable={false}
      />

      {/* Portal core cyan glow reflecting onto stone floor circle & walls (synced 3s breath) */}
      <div className="chamber-portal-spill" />
      <div className="chamber-floor-reflection" />

      {/* Low drifting atmospheric fog across the bottom of the chamber */}
      <div className="chamber-fog-band chamber-fog-a" />
      <div className="chamber-fog-band chamber-fog-b" />

      {/* Subtle corner vignette framing the portal focal point */}
      <div className="chamber-vignette" />
    </div>
  );
}
