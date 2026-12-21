import { useEffect, useRef } from "react";

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
}

const RUNE_GLYPHS = [
  "M0,-7 L0,7 M-4,-2 L4,-6",
  "M-4,7 L0,-7 L4,7 M-2,2 L2,2",
  "M-4,-7 V7 M-4,-2 L4,3",
  "M0,-7 L4,0 L0,7 L-4,0 Z",
  "M-4,-7 L4,7 M4,-7 L-4,7",
  "M-4,-7 H4 L-4,7 H4",
  "M0,-7 V7 M-4,-3 L0,-7 L4,-3",
  "M-4,7 V-7 L4,0 V7",
] as const;

const RUNE_COUNT = 16;

export interface FireLoadingPathwayProps {
  readonly progress: number;
  readonly isCompleting: boolean;
}

/**
 * Sleek obsidian-and-gold Fire Loading Pathway:
 * - Chamfered dark stone trough with subtle bronze/gold bevel border
 * - 16 engraved cyan runes lighting up one by one strictly from real progress
 * - Layered molten fire stream (crimson base -> wispy golden flame filaments -> white-hot spearhead)
 * - Rising sparks spawned strictly inside the filled portion [0, fillX]
 */
export default function FireLoadingPathway({
  progress,
  isCompleting,
}: FireLoadingPathwayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(progress);
  const completingRef = useRef(isCompleting);

  useEffect(() => {
    progressRef.current = Math.max(0, Math.min(1, progress));
  }, [progress]);

  useEffect(() => {
    completingRef.current = isCompleting;
  }, [isCompleting]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const MAX_SPARKS = 56;
    const sparks: SparkParticle[] = [];

    let width = 0;
    let height = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || 960;
      height = canvas.clientHeight || 64;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const drawFireStream = (dt: number) => {
      ctx.clearRect(0, 0, width, height);

      const prog = progressRef.current;
      const fillX = width * prog;
      const barH = Math.max(12, height - 28);
      const barTop = height - barH - 2;
      const barMid = barTop + barH * 0.5;

      if (fillX > 2) {
        ctx.save();

        // Layer 1: Deep ember crimson-orange base gradient inside the bar
        const baseGrad = ctx.createLinearGradient(0, barTop, 0, barTop + barH);
        baseGrad.addColorStop(0, "rgba(255, 132, 24, 0.25)");
        baseGrad.addColorStop(0.5, "rgba(218, 66, 10, 0.90)");
        baseGrad.addColorStop(1, "rgba(104, 18, 4, 0.96)");
        ctx.fillStyle = baseGrad;
        ctx.fillRect(0, barTop, fillX, barH);

        // Layer 2: Horizontal sleek molten streaks & swirling wispy flame filaments
        ctx.globalCompositeOperation = "lighter";
        for (let s = 0; s < 4; s++) {
          const speed = 120 + s * 42;
          const freq = 0.018 + s * 0.009;
          const amp = barH * (0.28 - s * 0.04);
          ctx.beginPath();
          for (let x = 0; x <= fillX; x += 6) {
            const taper = Math.min(1, (fillX - x + 8) / 28);
            const y =
              barMid +
              Math.sin(x * freq - elapsed * speed * 0.06 + s * 1.7) * amp * taper +
              Math.cos(x * (freq * 2.1) - elapsed * (2.6 + s * 0.9)) * (amp * 0.35);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.lineWidth = s === 3 ? 1.8 : 4.2 - s * 0.7;
          ctx.strokeStyle =
            s === 0
              ? "rgba(235, 86, 14, 0.52)"
              : s === 1
                ? "rgba(255, 166, 40, 0.58)"
                : s === 2
                  ? "rgba(255, 218, 104, 0.65)"
                  : "rgba(255, 250, 210, 0.78)";
          ctx.stroke();
        }

        // Layer 3: Sharp blazing leading spearhead flare at fillX
        const spearW = Math.min(fillX, 54);
        const spearGrad = ctx.createLinearGradient(fillX - spearW, barMid, fillX + 12, barMid);
        spearGrad.addColorStop(0, "rgba(255, 150, 28, 0)");
        spearGrad.addColorStop(0.65, "rgba(255, 224, 112, 0.85)");
        spearGrad.addColorStop(1, "rgba(255, 255, 232, 0.98)");
        ctx.fillStyle = spearGrad;
        ctx.beginPath();
        ctx.moveTo(fillX - spearW, barMid - barH * 0.42);
        ctx.lineTo(fillX + 8, barMid);
        ctx.lineTo(fillX - spearW, barMid + barH * 0.42);
        ctx.closePath();
        ctx.fill();

        const headR = completingRef.current ? 46 : 30;
        const headGrad = ctx.createRadialGradient(fillX, barMid, 1, fillX, barMid, headR);
        headGrad.addColorStop(0, "rgba(255, 254, 230, 0.98)");
        headGrad.addColorStop(0.3, "rgba(255, 198, 76, 0.74)");
        headGrad.addColorStop(0.7, "rgba(228, 86, 16, 0.24)");
        headGrad.addColorStop(1, "rgba(228, 86, 16, 0)");
        ctx.fillStyle = headGrad;
        ctx.beginPath();
        ctx.arc(fillX, barMid, headR, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalCompositeOperation = "source-over";
        ctx.restore();
      }

      // Layer 4: Fine rising embers spawned strictly within filled range [0, fillX]
      if (!prefersReducedMotion && fillX > 6 && sparks.length < MAX_SPARKS) {
        const count = completingRef.current ? 3 : 1;
        for (let k = 0; k < count; k++) {
          if (Math.random() < 0.7) {
            const nearFront = Math.random() < 0.6;
            const sx = nearFront
              ? Math.max(4, fillX - Math.random() * Math.min(54, fillX))
              : Math.random() * fillX;
            sparks.push({
              x: sx,
              y: barMid + (Math.random() - 0.5) * 6,
              vx: 10 + Math.random() * 24,
              vy: -(20 + Math.random() * 38),
              size: 0.9 + Math.random() * 1.5,
              life: 0,
              maxLife: 0.4 + Math.random() * 0.55,
            });
          }
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.life >= sp.maxLife || sp.x > fillX + 26) {
          sparks.splice(i, 1);
          continue;
        }
        const t = sp.life / sp.maxLife;
        const a = (1 - t) * 0.92;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * (1 - t * 0.35), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, ${Math.round(234 - t * 120)}, ${Math.round(
          145 - t * 120
        )}, ${a.toFixed(3)})`;
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      if (document.hidden) {
        lastTs = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min((now - lastTs) * 0.001, 0.05);
      lastTs = now;
      elapsed += dt;
      drawFireStream(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    if (prefersReducedMotion) {
      drawFireStream(0);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    const onVis = () => {
      if (!document.hidden) lastTs = performance.now();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const clamped = Math.max(0, Math.min(1, progress));
  const leadingPct = (clamped * 100).toFixed(2);

  return (
    <div className={`fire-pathway-container ${isCompleting ? "is-completing" : ""}`}>
      <div className="fire-stone-trough">
        {/* Corner diamond finials framing the stone bar */}
        <span className="fire-finial fire-finial-l" aria-hidden="true" />
        <span className="fire-finial fire-finial-r" aria-hidden="true" />

        {/* 16 engraved cyan runes lighting up sequentially with real progress */}
        <div className="fire-runes-row" aria-hidden="true">
          {Array.from({ length: RUNE_COUNT }).map((_, idx) => {
            const threshold = (idx + 0.5) / RUNE_COUNT;
            const isLit = clamped >= threshold;
            const sym = RUNE_GLYPHS[idx % RUNE_GLYPHS.length];
            return (
              <svg
                key={idx}
                className={`fire-rune-glyph ${isLit ? "is-lit" : ""}`}
                viewBox="-8 -10 16 20"
              >
                <path
                  d={sym}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            );
          })}
        </div>

        {/* Leading warm firelight glow casting upward onto chamber floor & explorer */}
        {clamped > 0.005 && (
          <div
            className="fire-leading-uplight"
            style={{ left: `${leadingPct}%` }}
            aria-hidden="true"
          />
        )}

        {/* Molten fire & embers canvas */}
        <canvas ref={canvasRef} className="fire-pathway-canvas" aria-hidden="true" />
      </div>
    </div>
  );
}
