import { useEffect, useRef } from "react";

interface OrbitMote {
  angle: number;
  radiusFrac: number;
  angularSpeed: number;
  radialSpeed: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
}

interface ChamberEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  isCyan: boolean;
}

interface EnergyArc {
  baseAngle: number;
  life: number;
  maxLife: number;
  points: number[];
}

export interface PortalParticlesCanvasProps {
  readonly isCompleting: boolean;
}

/**
 * Ambient portal particle, energy arc, and chamber dust simulation.
 * Runs via requestAnimationFrame, caps particle counts, pauses when document is hidden,
 * and respects prefers-reduced-motion.
 */
export default function PortalParticlesCanvas({
  isCompleting,
}: PortalParticlesCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const completingRef = useRef(isCompleting);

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

    const MAX_ORBIT_MOTES = 34;
    const MAX_CHAMBER_EMBERS = 36;
    const MAX_ARCS = 3;

    const orbitMotes: OrbitMote[] = [];
    const chamberEmbers: ChamberEmber[] = [];
    const arcs: EnergyArc[] = [];

    const spawnOrbitMote = (initial = false): OrbitMote => ({
      angle: Math.random() * Math.PI * 2,
      radiusFrac: initial ? 0.45 + Math.random() * 0.55 : 0.35 + Math.random() * 0.18,
      angularSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.22 + Math.random() * 0.35),
      radialSpeed: 0.045 + Math.random() * 0.06,
      size: 1.4 + Math.random() * 2.4,
      alpha: 0.35 + Math.random() * 0.55,
      life: initial ? Math.random() * 4.5 : 0,
      maxLife: 3.8 + Math.random() * 3.0,
    });

    const spawnChamberEmber = (initial = false): ChamberEmber => ({
      x: Math.random(),
      y: initial ? Math.random() : 0.92 + Math.random() * 0.12,
      vx: (Math.random() - 0.5) * 0.012,
      vy: -(0.014 + Math.random() * 0.022),
      size: 1.1 + Math.random() * 2.1,
      alpha: 0.22 + Math.random() * 0.5,
      isCyan: Math.random() < 0.45,
    });

    const spawnArc = (): EnergyArc => {
      const points: number[] = [];
      for (let i = 0; i < 6; i++) {
        points.push((Math.random() - 0.5) * 0.26);
      }
      return {
        baseAngle: Math.random() * Math.PI * 2,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
        points,
      };
    };

    for (let i = 0; i < MAX_ORBIT_MOTES; i++) orbitMotes.push(spawnOrbitMote(true));
    for (let i = 0; i < MAX_CHAMBER_EMBERS; i++) chamberEmbers.push(spawnChamberEmber(true));

    let width = 0;
    let height = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    window.addEventListener("resize", resize);

    let rafId = 0;
    let lastTs = performance.now();
    let arcTimer = 0.8;

    const drawFrame = (dt: number) => {
      ctx.clearRect(0, 0, width, height);
      const cx = width * 0.503;
      const cy = height * 0.5067;
      const portalR = height * 0.475;
      const flareMult = completingRef.current ? 1.55 : 1.0;

      // 1. Orbiting cyan motes drifting outward and fading
      for (let i = 0; i < orbitMotes.length; i++) {
        const m = orbitMotes[i];
        m.life += dt;
        m.angle += m.angularSpeed * dt * flareMult;
        m.radiusFrac += m.radialSpeed * dt * flareMult;
        if (m.life >= m.maxLife || m.radiusFrac > 1.28) {
          orbitMotes[i] = spawnOrbitMote(false);
          continue;
        }
        const progress = m.life / m.maxLife;
        const fade = Math.sin(progress * Math.PI);
        const r = portalR * m.radiusFrac;
        const px = cx + Math.cos(m.angle) * r;
        const py = cy + Math.sin(m.angle) * r;

        ctx.beginPath();
        ctx.arc(px, py, m.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(120, 246, 255, ${(m.alpha * fade).toFixed(3)})`;
        ctx.fill();
      }

      // 2. Thin cyan energy arcs occasionally bridging core to inner ring
      arcTimer -= dt;
      if (arcTimer <= 0 && arcs.length < MAX_ARCS && !prefersReducedMotion) {
        arcs.push(spawnArc());
        arcTimer = (completingRef.current ? 0.5 : 1.7) + Math.random() * 1.4;
      }

      for (let i = arcs.length - 1; i >= 0; i--) {
        const a = arcs[i];
        a.life += dt;
        if (a.life >= a.maxLife) {
          arcs.splice(i, 1);
          continue;
        }
        const fade = Math.sin((a.life / a.maxLife) * Math.PI);
        const rStart = portalR * 0.24;
        const rEnd = portalR * 0.46;

        ctx.beginPath();
        for (let s = 0; s <= 5; s++) {
          const t = s / 5;
          const r = rStart + (rEnd - rStart) * t;
          const jitter = s === 0 || s === 5 ? 0 : a.points[s];
          const ang = a.baseAngle + jitter;
          const x = cx + Math.cos(ang) * r;
          const y = cy + Math.sin(ang) * r;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(145, 252, 255, ${(0.68 * fade).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // 3. Rising chamber dust & warm gold embers
      for (let i = 0; i < chamberEmbers.length; i++) {
        const e = chamberEmbers[i];
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.y < -0.05 || e.x < -0.05 || e.x > 1.05) {
          chamberEmbers[i] = spawnChamberEmber(false);
          continue;
        }
        const px = e.x * width;
        const py = e.y * height;
        ctx.beginPath();
        ctx.arc(px, py, e.size, 0, Math.PI * 2);
        ctx.fillStyle = e.isCyan
          ? `rgba(116, 238, 255, ${(e.alpha * 0.65).toFixed(3)})`
          : `rgba(255, 200, 112, ${(e.alpha * 0.85).toFixed(3)})`;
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
      drawFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    if (prefersReducedMotion) {
      drawFrame(0);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        lastTs = performance.now();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return <canvas ref={canvasRef} className="portal-particles-canvas" aria-hidden="true" />;
}
