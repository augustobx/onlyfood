"use client";

import { useEffect, useId, useRef } from "react";
import confetti from "canvas-confetti";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function triggerChristmasConfetti(origin?: { x: number; y: number }) {
  if (prefersReducedMotion()) return;
  try {
    confetti({
      particleCount: 44,
      spread: 84,
      startVelocity: 32,
      gravity: 0.82,
      scalar: 0.95,
      origin: origin ?? { y: 0.72 },
      colors: ["#ef4444", "#22c55e", "#fbbf24", "#ffffff", "#fde68a"],
      shapes: ["star", "circle"],
      disableForReducedMotion: true,
    });
  } catch {
    // Decorativo
  }
}

export function triggerChristmasSparkleFromEvent(
  event?: { clientX?: number; clientY?: number }
) {
  if (prefersReducedMotion() || typeof window === "undefined") return;
  try {
    if (typeof event?.clientX === "number" || typeof event?.clientY === "number") {
      window.dispatchEvent(
        new CustomEvent("onlyfood:christmas-blast", {
          detail: { x: event?.clientX, y: event?.clientY, intensity: 1.45 },
        })
      );
    }
    const x =
      typeof event?.clientX === "number" && event.clientX > 0
        ? event.clientX / window.innerWidth
        : 0.5;
    const y =
      typeof event?.clientY === "number" && event.clientY > 0
        ? event.clientY / window.innerHeight
        : 0.55;
    confetti({
      particleCount: 24,
      spread: 74,
      startVelocity: 25,
      gravity: 0.65,
      scalar: 0.78,
      ticks: 60,
      origin: { x, y },
      colors: ["#fbbf24", "#fde68a", "#ffffff", "#ef4444", "#22c55e"],
      shapes: ["star", "circle"],
      disableForReducedMotion: true,
    });
  } catch {
    // Decorativo
  }
}

/**
 * Motor Canvas 2D navideño:
 * - Nieve atmosférica parallax + estrellas de 4 puntas + cristales visibles en claro y oscuro
 * - Estela mágica al mover el puntero
 * - Explosión de estrellas, nieve y onda luminosa en CADA click/tap de la pantalla
 */
export function ChristmasSnowCanvas({ variant = "dark" }: { variant?: "light" | "dark" }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });

    const count = width < 640 ? 42 : 70;
    const snowParticles = Array.from({ length: count }, (_, idx) => {
      const isStar = idx % 5 === 0;
      const isGold = idx % 6 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: isStar ? 3.2 + Math.random() * 2.5 : 1.8 + Math.random() * 3.4,
        vy: 0.6 + Math.random() * 1.25,
        vx: (Math.random() - 0.5) * 0.4,
        phase: Math.random() * Math.PI * 2,
        freq: 0.008 + Math.random() * 0.014,
        alpha: variant === "light" ? 0.55 + Math.random() * 0.35 : 0.45 + Math.random() * 0.5,
        isStar,
        isGold,
      };
    });

    type BurstParticle = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      life: number;
      maxLife: number;
      color: string;
      isStar: boolean;
      rot: number;
      vrot: number;
    };

    type ShockwaveRing = {
      x: number;
      y: number;
      radius: number;
      maxRadius: number;
      life: number;
      maxLife: number;
      color: string;
    };

    const bursts: BurstParticle[] = [];
    const rings: ShockwaveRing[] = [];
    const burstColors =
      variant === "light"
        ? ["#dc2626", "#15803d", "#d97706", "#0284c7", "#fbbf24"]
        : ["#fde68a", "#fbbf24", "#ffffff", "#ef4444", "#4ade80"];

    const spawnClickMagic = (cx: number, cy: number, intensity = 1) => {
      rings.push({
        x: cx,
        y: cy,
        radius: 6,
        maxRadius: 72 * intensity,
        life: 0,
        maxLife: 30,
        color: variant === "light" ? "#d97706" : "#fde68a",
      });
      rings.push({
        x: cx,
        y: cy,
        radius: 3,
        maxRadius: 46 * intensity,
        life: 0,
        maxLife: 22,
        color: variant === "light" ? "#dc2626" : "#4ade80",
      });
      const n = Math.round(22 * intensity);
      for (let i = 0; i < n; i++) {
        const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.35;
        const speed = (1.9 + Math.random() * 4.6) * Math.min(intensity, 1.35);
        bursts.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.25,
          size: 3.6 + Math.random() * 4.4,
          life: 0,
          maxLife: 36 + Math.floor(Math.random() * 20),
          color: burstColors[i % burstColors.length],
          isStar: i % 2 === 0,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 0.24,
        });
      }
      if (bursts.length > 320) bursts.splice(0, bursts.length - 320);
    };

    let lastTrailAt = 0;
    const onPointerDown = (e: PointerEvent) => {
      spawnClickMagic(e.clientX, e.clientY, 1);
    };
    const onMagicBlast = (ev: Event) => {
      const detail = (ev as CustomEvent<{ x?: number; y?: number; intensity?: number }>).detail;
      const cx = typeof detail?.x === "number" && detail.x > 0 ? detail.x : width * 0.5;
      const cy = typeof detail?.y === "number" && detail.y > 0 ? detail.y : height * 0.45;
      spawnClickMagic(cx, cy, detail?.intensity ?? 1.4);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const now = performance.now();
      if (now - lastTrailAt < 38) return;
      lastTrailAt = now;
      bursts.push({
        x: e.clientX + (Math.random() - 0.5) * 8,
        y: e.clientY + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 0.8,
        vy: 0.4 + Math.random() * 0.9,
        size: 2.2 + Math.random() * 2.2,
        life: 0,
        maxLife: 24,
        color: variant === "light" ? "#d97706" : "#fde68a",
        isStar: true,
        rot: Math.random() * Math.PI,
        vrot: 0.08,
      });
    };

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("onlyfood:christmas-blast", onMagicBlast);

    const drawStar = (x: number, y: number, r: number, rot: number) => {
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      const outer = r * 1.45;
      const inner = r * 0.42;
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? outer : inner;
        const ang = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
    };

    let tick = 0;
    const draw = () => {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      // 1. Nieve y estrellas flotantes
      for (const p of snowParticles) {
        p.y += p.vy;
        p.x += p.vx + Math.sin(tick * p.freq + p.phase) * 0.55;
        if (p.y > height + 14) {
          p.y = -14;
          p.x = Math.random() * width;
        }
        if (p.x > width + 14) p.x = -14;
        if (p.x < -14) p.x = width + 14;

        const twinkle = p.isStar ? 0.65 + 0.35 * Math.sin(tick * 0.07 + p.phase) : 1;
        ctx.save();
        ctx.globalAlpha = p.alpha * twinkle;

        if (p.isGold) {
          ctx.fillStyle = variant === "light" ? "#d97706" : "#fde68a";
          ctx.shadowColor = "rgba(251, 191, 36, 0.72)";
          ctx.shadowBlur = 9;
        } else {
          ctx.fillStyle = variant === "light" ? "#7dd3fc" : "#ffffff";
          ctx.shadowColor =
            variant === "light" ? "rgba(14, 116, 144, 0.32)" : "rgba(255, 255, 255, 0.5)";
          ctx.shadowBlur = variant === "light" ? 4 : 7;
        }

        if (p.isStar) {
          drawStar(p.x, p.y, p.r, tick * 0.012 + p.phase);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Ondas expansivas de clicks
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.life += 1;
        if (ring.life >= ring.maxLife) {
          rings.splice(i, 1);
          continue;
        }
        const progress = ring.life / ring.maxLife;
        const currR = ring.radius + (ring.maxRadius - ring.radius) * (1 - Math.pow(1 - progress, 3));
        ctx.save();
        ctx.globalAlpha = (1 - progress) * 0.65;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 2.5 * (1 - progress) + 0.6;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, currR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Partículas mágicas de clicks y puntero
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life += 1;
        if (b.life >= b.maxLife) {
          bursts.splice(i, 1);
          continue;
        }
        b.x += b.vx;
        b.y += b.vy;
        b.vy += 0.075;
        b.vx *= 0.985;
        b.rot += b.vrot;
        const fade = 1 - b.life / b.maxLife;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 8;
        if (b.isStar) {
          drawStar(b.x, b.y, b.size * (0.6 + fade * 0.5), b.rot);
        } else {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("onlyfood:christmas-blast", onMagicBlast);
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="christmas-snowfall-overlay pointer-events-none fixed inset-0 z-[120]"
    />
  );
}

// Alias de compatibilidad
export const ChristmasSnowfall = ChristmasSnowCanvas;

const BULB_COLORS = [
  { fill: "#ef4444", hot: "#fecaca", glow: "rgba(239,68,68,0.95)", cls: "christmas-bulb-a" },
  { fill: "#fbbf24", hot: "#fef9c3", glow: "rgba(251,191,36,0.98)", cls: "christmas-bulb-b" },
  { fill: "#22c55e", hot: "#bbf7d0", glow: "rgba(34,197,94,0.95)", cls: "christmas-bulb-a" },
  { fill: "#38bdf8", hot: "#e0f2fe", glow: "rgba(56,189,248,0.92)", cls: "christmas-bulb-b" },
  { fill: "#f43f5e", hot: "#ffe4e6", glow: "rgba(244,63,94,0.95)", cls: "christmas-bulb-a" },
  { fill: "#fde047", hot: "#ffffff", glow: "rgba(253,224,71,0.98)", cls: "christmas-bulb-b" },
] as const;

export function ChristmasStringLights({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`christmas-lights-garland pointer-events-none w-full overflow-hidden select-none ${className}`}
    >
      <div className="flex w-max min-w-full">
        {Array.from({ length: 10 }).map((_, segIdx) => (
          <svg
            key={segIdx}
            viewBox="0 0 240 44"
            className="h-[32px] sm:h-[36px] w-[220px] sm:w-[240px] shrink-0 overflow-visible"
            fill="none"
          >
            {/* Guirnalda de pino */}
            <path
              d="M0 4 Q 30 17 60 6 T 120 6 T 180 6 T 240 4"
              stroke="#0c361d"
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            <path
              d="M0 4 Q 30 17 60 6 T 120 6 T 180 6 T 240 4"
              stroke="#16a34a"
              strokeWidth="2"
              strokeDasharray="2 4"
              strokeLinecap="round"
            />
            <circle cx="60" cy="7" r="2.5" fill="#ef4444" />
            <circle cx="180" cy="7" r="2.5" fill="#ef4444" />
            {BULB_COLORS.map((bulb, i) => {
              const x = 20 + i * 40;
              const wireY = i % 2 === 0 ? 11 : 8;
              return (
                <g key={i} className={bulb.cls} style={{ color: bulb.glow }}>
                  {/* Halo de luz */}
                  <circle cx={x} cy={wireY + 14} r="13" fill={bulb.glow} opacity="0.28" />
                  {/* Casquillo */}
                  <rect x={x - 3.4} y={wireY - 1} width="6.8" height="5.4" rx="1.2" fill="#92400e" />
                  <rect x={x - 2.4} y={wireY - 2.2} width="4.8" height="2" rx="1" fill="#fde68a" />
                  {/* Bombita */}
                  <path
                    d={`M${x} ${wireY + 4} C${x + 6.4} ${wireY + 6.8} ${x + 6} ${wireY + 16} ${x} ${wireY + 20} C${x - 6} ${wireY + 16} ${x - 6.4} ${wireY + 6.8} ${x} ${wireY + 4} Z`}
                    fill={bulb.fill}
                  />
                  {/* Filamento */}
                  <ellipse cx={x} cy={wireY + 12} rx="2.4" ry="3.8" fill={bulb.hot} opacity="0.9" />
                </g>
              );
            })}
          </svg>
        ))}
      </div>
    </div>
  );
}

/**
 * Papá Noel volando en trineo tirado por 3 renos bajo luna y estrellas en el cielo del Hero.
 */
export function SantaSleighFlyover({ className = "" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const trailId = `trail-${uid}`;
  const coatId = `coat-${uid}`;
  const goldId = `gold-${uid}`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-1 sm:top-2 overflow-hidden select-none z-[5] ${className}`}
    >
      {/* Luna llena invernal luminosa */}
      <div className="absolute right-8 sm:right-24 top-2 h-16 w-16 sm:h-24 sm:w-24 rounded-full bg-gradient-to-br from-[#fef9c3] via-[#fde68a] to-[#f59e0b]/40 opacity-35 blur-[1px] shadow-[0_0_45px_rgba(254,240,138,0.5)]" />

      <div className="santa-sleigh-flight flex items-center w-max">
        <svg
          viewBox="0 0 430 105"
          className="h-16 sm:h-24 w-auto drop-shadow-[0_8px_18px_rgba(0,0,0,0.45)]"
          fill="none"
        >
          <defs>
            <linearGradient id={trailId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#fde68a" stopOpacity="0" />
              <stop offset="60%" stopColor="#fde68a" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.96" />
            </linearGradient>
            <linearGradient id={coatId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f87171" />
              <stop offset="50%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#7f1d1d" />
            </linearGradient>
            <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="50%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>

          {/* Estela brillante de magia navideña */}
          <path d="M4 68 Q 62 56 116 66" stroke={`url(#${trailId})`} strokeWidth="5.5" strokeLinecap="round" />
          <path d="M22 77 Q 76 69 120 72" stroke={`url(#${trailId})`} strokeWidth="3" strokeLinecap="round" opacity="0.75" />
          <circle cx="24" cy="61" r="2.6" fill="#fde68a" className="christmas-bulb-a" />
          <circle cx="52" cy="73" r="2.2" fill="#ffffff" className="christmas-bulb-b" />
          <circle cx="78" cy="58" r="2.8" fill="#fbbf24" className="christmas-bulb-a" />
          <path d="M98 62 L100 67 L105 68 L100 69 L98 74 L96 69 L91 68 L96 67 Z" fill="#fef08a" className="christmas-bulb-b" />

          {/* Bolsa repleta de regalos */}
          <ellipse cx="132" cy="54" rx="15" ry="14" fill="#15803d" />
          <rect x="119" y="38" width="12" height="11" rx="2" transform="rotate(-12 119 38)" fill="#fbbf24" />
          <rect x="133" y="36" width="11" height="11" rx="2" transform="rotate(10 133 36)" fill="#ef4444" />
          <path d="M125 39 V49 M120 44 H130" stroke="#dc2626" strokeWidth="1.8" />

          {/* Papá Noel */}
          <circle cx="155" cy="39" r="8" fill="#fed7aa" />
          <path d="M147 41 C147 51 163 51 163 41 C159 44 151 44 147 41 Z" fill="#ffffff" />
          <path d="M146 35 C146 25 158 22 164 29 L159 34 Z" fill={`url(#${coatId})`} />
          <rect x="146" y="33" width="16" height="3.8" rx="1.9" fill="#ffffff" />
          <circle cx="145" cy="27" r="2.8" fill="#ffffff" />
          <path d="M142 60 C142 45 166 45 168 60 Z" fill={`url(#${coatId})`} />
          <path d="M161 49 L174 37" stroke={`url(#${coatId})`} strokeWidth="6" strokeLinecap="round" />
          <circle cx="176" cy="36" r="3" fill="#ffffff" />

          {/* Trineo */}
          <path d="M112 58 C116 74 176 76 186 58 C176 52 167 59 156 59 C140 59 124 48 112 58 Z" fill={`url(#${coatId})`} stroke="#fde68a" strokeWidth="2" />
          <path d="M104 82 H180 C191 82 197 74 193 67" stroke={`url(#${goldId})`} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M128 70 L124 82 M164 70 L168 82" stroke={`url(#${goldId})`} strokeWidth="2.8" strokeLinecap="round" />

          {/* Riendas doradas */}
          <path d="M184 55 Q 270 48 368 42" stroke="#fde68a" strokeWidth="1.6" strokeDasharray="3 2" opacity="0.92" />
          <path d="M184 59 Q 245 57 308 50" stroke="#fde68a" strokeWidth="1.3" opacity="0.82" />

          {/* Reno 1 (trasero) */}
          <g transform="translate(218, 36)">
            <ellipse cx="26" cy="23" rx="15" ry="8" fill="#92400e" />
            <path d="M36 19 L44 9" stroke="#92400e" strokeWidth="6.5" strokeLinecap="round" />
            <circle cx="46" cy="9" r="5" fill="#a16207" />
            <path d="M44 4 L41 -3 M47 4 L51 -2" stroke="#fde68a" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M14 26 L5 33 M36 26 L46 32 M19 28 L13 37 M32 28 L39 38" stroke="#78350f" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M33 15 L41 21" stroke="#dc2626" strokeWidth="2.4" strokeLinecap="round" />
          </g>

          {/* Reno 2 (medio) */}
          <g transform="translate(284, 30)">
            <ellipse cx="27" cy="23" rx="15.5" ry="8.5" fill="#a16207" />
            <path d="M37 19 L45 9" stroke="#a16207" strokeWidth="7" strokeLinecap="round" />
            <circle cx="47" cy="9" r="5.4" fill="#b45309" />
            <path d="M45 4 L42 -3 M48 4 L53 -2" stroke="#fef3c7" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M15 26 L5 34 M37 26 L48 33 M20 28 L14 38 M33 28 L41 39" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
            <path d="M34 15 L42 21" stroke="#16a34a" strokeWidth="2.4" strokeLinecap="round" />
          </g>

          {/* Reno líder Rodolfo con nariz roja iluminada */}
          <g transform="translate(350, 22)">
            <ellipse cx="29" cy="25" rx="17" ry="9" fill="#b45309" />
            <path d="M40 21 L49 10" stroke="#b45309" strokeWidth="7.5" strokeLinecap="round" />
            <circle cx="51" cy="10" r="6" fill="#d97706" />
            <path d="M49 5 L45 -4 M47 1 L42 0 M53 5 L58 -4" stroke="#fef3c7" strokeWidth="2" strokeLinecap="round" />
            <path d="M37 16 L46 23" stroke="#dc2626" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M16 28 L5 36 M40 28 L53 33 M21 30 L14 40 M36 30 L44 41" stroke="#92400e" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="58" cy="11" r="9" fill="rgba(239,68,68,0.42)" className="christmas-rudolph-glow" />
            <circle cx="58" cy="11" r="3.8" fill="#ef4444" className="christmas-rudolph-glow" />
            <circle cx="57" cy="10" r="1.2" fill="#fecaca" />
          </g>
        </svg>
      </div>
    </div>
  );
}

/**
 * Silueta panorámica de bosque de pinos nevados y colinas para el Hero.
 */
export function ChristmasForestSilhouette({ mode = "dark" }: { mode?: "light" | "dark" }) {
  const treeBack = mode === "dark" ? "rgba(5, 25, 17, 0.78)" : "rgba(11, 56, 37, 0.45)";
  const treeFront = mode === "dark" ? "rgba(8, 39, 26, 0.94)" : "rgba(15, 76, 49, 0.65)";
  const snowHill = mode === "dark" ? "rgba(255, 255, 255, 0.16)" : "rgba(255, 253, 248, 0.9)";

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 110"
      preserveAspectRatio="none"
      className="pointer-events-none absolute bottom-0 left-0 right-0 h-16 sm:h-24 w-full select-none z-[2]"
      fill="none"
    >
      <path
        d="M20 110 L42 52 L64 110 M85 110 L114 38 L143 110 M180 110 L205 56 L230 110 M960 110 L988 46 L1016 110 M1038 110 L1072 34 L1106 110 M1125 110 L1154 50 L1183 110"
        fill={treeBack}
      />
      <path
        d="M52 110 L78 58 L104 110 M132 110 L160 66 L188 110 M995 110 L1022 60 L1049 110 M1090 110 L1120 62 L1150 110"
        fill={treeFront}
      />
      <path
        d="M0 92 Q 190 68 380 90 T 760 88 T 1200 84 L 1200 110 L 0 110 Z"
        fill={snowHill}
      />
    </svg>
  );
}

/**
 * Gorro navideño 3D curvo calibrado al arco superior del globo circular para abrazar la esfera sin verse pegado.
 */
export function SantaHatBadge({ className = "w-16 h-auto" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const velvetId = `hat-velvet-${uid}`;
  const furId = `hat-fur-${uid}`;
  const pomId = `hat-pom-${uid}`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 76"
      className={`pointer-events-none select-none drop-shadow-[0_4px_6px_rgba(0,0,0,0.38)] ${className}`}
      fill="none"
    >
      <defs>
        <linearGradient id={velvetId} x1="0.1" y1="0.1" x2="0.9" y2="0.9">
          <stop offset="0%" stopColor="#f87171" />
          <stop offset="48%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </linearGradient>
        <linearGradient id={furId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="68%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <radialGradient id={pomId} cx="0.35" cy="0.35" r="0.65">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </radialGradient>
      </defs>

      {/* Terciopelo rojo cayendo hacia un lado */}
      <path
        d="M18 58 C22 24 52 6 84 13 C100 17 108 31 100 39 C93 33 86 31 82 36 C88 42 93 50 98 56 C72 44 43 45 18 58 Z"
        fill={`url(#${velvetId})`}
      />
      <path
        d="M31 46 C38 25 57 14 78 16"
        stroke="rgba(255,255,255,0.3)"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M75 27 C81 31 83 41 83 50"
        stroke="rgba(127,29,29,0.45)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Sombra proyectada directamente sobre la esfera */}
      <path
        d="M11 65 Q60 41 108 65"
        stroke="rgba(15,23,42,0.38)"
        strokeWidth="6"
        strokeLinecap="round"
      />

      {/* Banda blanca curva que abraza el borde circular del globo */}
      <path
        d="M10 61 C26 49 42 44 60 44 C78 44 94 49 109 61 C113 65 110 71 104 69 C88 59 74 55 60 55 C46 55 31 59 16 69 C10 71 6 65 10 61 Z"
        fill={`url(#${furId})`}
      />
      <circle cx="21" cy="59" r="5.4" fill="#ffffff" />
      <circle cx="36" cy="52" r="5.6" fill="#ffffff" />
      <circle cx="52" cy="49" r="5.8" fill="#ffffff" />
      <circle cx="68" cy="49.5" r="5.8" fill="#ffffff" />
      <circle cx="84" cy="53" r="5.6" fill="#ffffff" />
      <circle cx="99" cy="59" r="5.2" fill="#ffffff" />

      {/* Pompón suave */}
      <circle cx="103" cy="38" r="9.5" fill={`url(#${pomId})`} />
    </svg>
  );
}

export function ChristmasReindeer({ className = "w-16 h-16" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const furId = `deer-${uid}`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 96"
      className={`pointer-events-none select-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.28)] ${className}`}
      fill="none"
    >
      <defs>
        <radialGradient id={furId} cx="0.4" cy="0.35" r="0.65">
          <stop offset="0%" stopColor="#d97706" />
          <stop offset="65%" stopColor="#92400e" />
          <stop offset="100%" stopColor="#78350f" />
        </radialGradient>
      </defs>
      <path d="M31 32 C24 22 20 14 23 7 M25 22 L15 19 M27 16 L33 10" stroke="#fde68a" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M65 32 C72 22 76 14 73 7 M71 22 L81 19 M69 16 L63 10" stroke="#fde68a" strokeWidth="4.2" strokeLinecap="round" />
      <circle cx="15" cy="19" r="3.4" fill="#ef4444" className="christmas-bulb-a" style={{ color: "rgba(239,68,68,0.9)" }} />
      <circle cx="33" cy="10" r="3.2" fill="#fbbf24" className="christmas-bulb-b" style={{ color: "rgba(251,191,36,0.9)" }} />
      <circle cx="63" cy="10" r="3.2" fill="#22c55e" className="christmas-bulb-a" style={{ color: "rgba(34,197,94,0.9)" }} />
      <circle cx="81" cy="19" r="3.4" fill="#38bdf8" className="christmas-bulb-b" style={{ color: "rgba(56,189,248,0.9)" }} />
      <ellipse cx="24" cy="39" rx="9" ry="5" transform="rotate(-22 24 39)" fill="#78350f" />
      <ellipse cx="24" cy="39" rx="5.5" ry="2.8" transform="rotate(-22 24 39)" fill="#fcd34d" opacity="0.6" />
      <ellipse cx="72" cy="39" rx="9" ry="5" transform="rotate(22 72 39)" fill="#78350f" />
      <ellipse cx="72" cy="39" rx="5.5" ry="2.8" transform="rotate(22 72 39)" fill="#fcd34d" opacity="0.6" />
      <path d="M28 71 C35 80 61 80 68 71 L65 86 C55 89 41 89 31 86 Z" fill="#dc2626" />
      <path d="M55 75 L64 88 L56 90 L48 77 Z" fill="#15803d" />
      <path d="M33 76 H63" stroke="#fde68a" strokeWidth="2.5" strokeDasharray="5 4" strokeLinecap="round" />
      <ellipse cx="48" cy="49" rx="21.5" ry="20.5" fill={`url(#${furId})`} />
      <ellipse cx="48" cy="59" rx="15" ry="11.5" fill="#fef3c7" />
      <circle cx="39" cy="44" r="3.4" fill="#1c1917" />
      <circle cx="40.2" cy="42.8" r="1.2" fill="#ffffff" />
      <circle cx="57" cy="44" r="3.4" fill="#1c1917" />
      <circle cx="58.2" cy="42.8" r="1.2" fill="#ffffff" />
      <path d="M42 64 Q48 69 54 64" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="48" cy="56" r="9.5" fill="rgba(239,68,68,0.28)" className="christmas-rudolph-glow" />
      <circle cx="48" cy="56" r="6" fill="#dc2626" className="christmas-rudolph-glow" />
      <ellipse cx="46" cy="54" rx="2.1" ry="1.4" fill="#fecaca" />
    </svg>
  );
}

export function ChristmasElf({ className = "w-16 h-16" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const hatId = `elf-hat-${uid}`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 96"
      className={`pointer-events-none select-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.26)] ${className}`}
      fill="none"
    >
      <defs>
        <linearGradient id={hatId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#14532d" />
        </linearGradient>
      </defs>
      <path d="M27 48 L12 40 L24 56 Z" fill="#fdba74" />
      <path d="M69 48 L84 40 L72 56 Z" fill="#fdba74" />
      <path d="M27 72 C34 83 62 83 69 72 L73 91 H23 Z" fill="#15803d" />
      <path d="M29 71 L38 79 L44 72 L52 79 L58 72 L67 71 Z" fill="#dc2626" />
      <circle cx="48" cy="84" r="2.8" fill="#fbbf24" />
      <circle cx="48" cy="52" r="21" fill="#fed7aa" />
      <ellipse cx="34" cy="57" rx="4.2" ry="2.5" fill="#fb7185" opacity="0.58" />
      <ellipse cx="62" cy="57" rx="4.2" ry="2.5" fill="#fb7185" opacity="0.58" />
      <circle cx="40" cy="49" r="3" fill="#1c1917" />
      <circle cx="41" cy="48" r="1" fill="#ffffff" />
      <circle cx="56" cy="49" r="3" fill="#1c1917" />
      <circle cx="57" cy="48" r="1" fill="#ffffff" />
      <path d="M41 59 Q48 66 55 59" stroke="#9a3412" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M26 39 C29 19 48 11 72 13 C64 21 67 31 70 39 Z" fill={`url(#${hatId})`} />
      <path d="M26 39 C36 33 60 33 70 39 C64 43 32 43 26 39 Z" fill="#dc2626" />
      <path d="M28 39 L34 45 L41 39 L48 45 L55 39 L62 45 L68 39" fill="#dc2626" />
      <circle cx="74" cy="14" r="5" fill="#fbbf24" className="christmas-bulb-b" style={{ color: "rgba(251,191,36,0.9)" }} />
      <circle cx="72.5" cy="12.5" r="1.4" fill="#fef9c3" />
    </svg>
  );
}

export function ChristmasHollyCorner({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 36 36"
      className={`pointer-events-none select-none ${className}`}
      fill="none"
    >
      <path d="M17 17 C11 10 5 11 3 16 C8 18 11 22 17 17 Z" fill="#15803d" />
      <path d="M17 17 C20 10 27 8 32 12 C27 16 24 21 17 17 Z" fill="#166534" />
      <circle cx="16.5" cy="18.5" r="3.4" fill="#dc2626" />
      <circle cx="21.5" cy="21" r="3.1" fill="#b91c1c" />
      <circle cx="15.5" cy="23.5" r="2.9" fill="#ef4444" />
      <circle cx="15.5" cy="17.5" r="0.9" fill="#fecaca" />
    </svg>
  );
}

export function ChristmasHangingBaubles({ className = "" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <div aria-hidden="true" className={`pointer-events-none flex items-start gap-2.5 select-none ${className}`}>
      <svg viewBox="0 0 32 68" className="h-14 w-7 christmas-bauble-sway drop-shadow-md">
        <defs>
          <radialGradient id={`b1-${uid}`} cx="0.35" cy="0.3" r="0.65">
            <stop offset="0%" stopColor="#fca5a5" />
            <stop offset="45%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </radialGradient>
        </defs>
        <line x1="16" y1="0" x2="16" y2="30" stroke="#fde68a" strokeWidth="1.6" />
        <rect x="12" y="28" width="8" height="5" rx="1.5" fill="#fbbf24" />
        <circle cx="16" cy="46" r="13" fill={`url(#b1-${uid})`} />
        <path d="M5 45 Q16 52 27 45" stroke="#fde68a" strokeWidth="2" fill="none" />
        <ellipse cx="11.5" cy="39" rx="2.4" ry="3.8" transform="rotate(-20 11.5 39)" fill="rgba(255,255,255,0.45)" />
      </svg>
      <svg viewBox="0 0 32 82" className="h-16 w-7 christmas-bauble-sway-delay drop-shadow-md">
        <defs>
          <radialGradient id={`b2-${uid}`} cx="0.35" cy="0.3" r="0.65">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#92400e" />
          </radialGradient>
        </defs>
        <line x1="16" y1="0" x2="16" y2="42" stroke="#fde68a" strokeWidth="1.6" />
        <rect x="12" y="40" width="8" height="5" rx="1.5" fill="#f59e0b" />
        <circle cx="16" cy="58" r="13" fill={`url(#b2-${uid})`} />
        <path d="M16 50 L18 56 L24 56 L19 59 L21 65 L16 61 L11 65 L13 59 L8 56 L14 56 Z" fill="#fef3c7" />
        <ellipse cx="11.5" cy="51" rx="2.2" ry="3.4" transform="rotate(-20 11.5 51)" fill="rgba(255,255,255,0.5)" />
      </svg>
      <svg viewBox="0 0 32 60" className="h-12 w-7 christmas-bauble-sway drop-shadow-md">
        <defs>
          <radialGradient id={`b3-${uid}`} cx="0.35" cy="0.3" r="0.65">
            <stop offset="0%" stopColor="#86efac" />
            <stop offset="50%" stopColor="#15803d" />
            <stop offset="100%" stopColor="#052e16" />
          </radialGradient>
        </defs>
        <line x1="16" y1="0" x2="16" y2="24" stroke="#fde68a" strokeWidth="1.6" />
        <rect x="12" y="22" width="8" height="5" rx="1.5" fill="#fbbf24" />
        <circle cx="16" cy="40" r="12" fill={`url(#b3-${uid})`} />
        <ellipse cx="11.5" cy="34" rx="2" ry="3.2" transform="rotate(-20 11.5 34)" fill="rgba(255,255,255,0.42)" />
        <circle cx="18" cy="44" r="1.8" fill="#fde68a" />
      </svg>
    </div>
  );
}

export function ChristmasSnowCap({ className = "w-full h-4" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 22"
      preserveAspectRatio="none"
      className={`pointer-events-none block select-none ${className}`}
      fill="none"
    >
      <path
        d="M0 0 H320 V10 C304 18 286 17 270 10 C254 4 236 19 216 13 C196 8 180 20 160 12 C140 5 124 18 104 12 C84 7 66 19 48 11 C30 5 14 16 0 9 Z"
        fill="rgba(255,255,255,0.96)"
      />
      <path
        d="M0 9 C14 16 30 5 48 11 C66 19 84 7 104 12 C124 18 140 5 160 12 C180 20 196 8 216 13 C236 19 254 4 270 10 C286 17 304 18 320 10"
        stroke="rgba(186,230,253,0.85)"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function ChristmasCandyDivider({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`christmas-candy-bar h-2 w-full rounded-full shadow-xs ${className}`} />;
}
