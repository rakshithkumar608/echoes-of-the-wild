const EMBLEM_MOTES = [
  { id: 0, left: "14%", top: "24%", delay: "0s", duration: "6.5s" },
  { id: 1, left: "84%", top: "28%", delay: "1.6s", duration: "7.2s" },
  { id: 2, left: "22%", top: "76%", delay: "2.4s", duration: "6.8s" },
  { id: 3, left: "78%", top: "74%", delay: "0.9s", duration: "7.5s" },
  { id: 4, left: "50%", top: "8%", delay: "3.1s", duration: "6.2s" },
  { id: 5, left: "48%", top: "92%", delay: "1.9s", duration: "7.0s" },
] as const;

export default function GameLogo() {
  return (
    <div className="game-logo" role="img" aria-label="Echoes of the Wild">
      {/* Subtle floating cyan energy particles around the emblem */}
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

      {/* Emblem layer + masked travelling cyan light sheen */}
      <div className="game-logo-emblem-wrap">
        <img
          className="game-logo-emblem"
          src="/assets/ui/echoes_emblem.png"
          alt=""
          draggable={false}
        />
        <div className="game-logo-emblem-sheen" aria-hidden="true" />
      </div>

      {/* Wordmark layer + masked metallic shimmer */}
      <div className="game-logo-wordmark-wrap">
        <img
          className="game-logo-wordmark"
          src="/assets/ui/echoes_wordmark.png"
          alt="Echoes of the Wild"
          draggable={false}
        />
        <div className="game-logo-wordmark-shimmer" aria-hidden="true" />
      </div>
    </div>
  );
}
