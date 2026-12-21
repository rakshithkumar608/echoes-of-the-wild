const EMBLEM_MOTES = [
  { id: 0, left: "54%", top: "10%", delay: "0.2s", duration: "7.2s" },
  { id: 1, left: "84%", top: "48%", delay: "1.8s", duration: "7.8s" },
  { id: 2, left: "16%", top: "68%", delay: "2.6s", duration: "7.4s" },
  { id: 3, left: "66%", top: "88%", delay: "1.1s", duration: "8.0s" },
] as const;

export default function GameLogo() {
  return (
    <div className="game-logo" role="img" aria-label="Echoes of the Wild">
      {/* Subtle drifting cyan energy motes framing the logo */}
      <div className="game-logo-motes" aria-hidden="true">
        {EMBLEM_MOTES.map((mote) => (
          <span
            key={mote.id}
            className="game-logo-mote"
            style={{
              left: mote.left,
              top: mote.top,
              animationDelay: mote.delay,
              animationDuration: mote.duration,
            }}
          />
        ))}
      </div>

      {/* Separate transparent ECHOES OF THE WILD logo asset with cyan pulse & shimmer */}
      <div className="game-logo-lockup-wrap">
        <img
          className="game-logo-lockup"
          src="/assets/ui/splash_logo_wild.png"
          alt="Echoes of the Wild"
          draggable={false}
        />
        <div className="game-logo-lockup-shimmer" aria-hidden="true" />
      </div>
    </div>
  );
}
