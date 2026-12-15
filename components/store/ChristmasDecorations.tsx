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
      particleCount: 34,
      spread: 72,
      startVelocity: 28,
      gravity: 0.85,
      scalar: 0.9,
      origin: origin ?? { y: 0.72 },
      colors: ["#ef4444", "#16a34a", "#fbbf24", "#ffffff", "#fde68a"],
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
    const x =
      typeof event?.clientX === "number" && event.clientX > 0
        ? event.clientX / window.innerWidth
        : 0.5;
    const y =
      typeof event?.clientY === "number" && event.clientY > 0
        ? event.clientY / window.innerHeight
        : 0.55;
    confetti({
      particleCount: 10,
      spread: 45,
      startVelocity: 16,
      gravity: 0.65,
      scalar: 0.58,
      ticks: 45,
      origin: { x, y },
      colors: ["#fbbf24", "#fde68a", "#ffffff", "#ef4444"],
      shapes: ["star"],
      disableForReducedMotion: true,
    });
  } catch {
    // Decorativo
  }
}

/**
 * Nieve atmosférica en Canvas 2D con profundidad parallax, copos cristalinos y destellos dorados.
 */
export function ChristmasSnowCanvas({ variant = "light" }: { variant?: "light" | "dark" }) {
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

    const count = width < 640 ? 34 : 58;
    const particles = Array.from({ length: count }, (_, idx) => {
      const isStar = idx % 5 === 0;
      const isGold = idx % 7 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: isStar ? 2.4 + Math.random() * 2.2 : 1.5 + Math.random() * 3.1,
        vy: 0.45 + Math.random() * 1.1,
        vx: (Math.random() - 0.5) * 0.35,
        phase: Math.random() * Math.PI * 2,
        freq: 0.008 + Math.random() * 0.015,
        alpha: 0.38 + Math.random() * 0.52,
        isStar,
        isGold,
      };
    });

    let tick = 0;
    const draw = () => {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.y += p.vy;
        p.x += p.vx + Math.sin(tick * p.freq + p.phase) * 0.45;
        if (p.y > height + 12) {
          p.y = -12;
          p.x = Math.random() * width;
        }
        if (p.x > width + 12) p.x = -12;
        if (p.x < -12) p.x = width + 12;

        const twinkle = p.isStar ? 0.65 + 0.35 * Math.sin(tick * 0.06 + p.phase) : 1;
        ctx.save();
        ctx.globalAlpha = p.alpha * twinkle;

        if (p.isGold) {
          ctx.fillStyle = "#fde68a";
          ctx.shadowColor = "rgba(251, 191, 36, 0.7)";
          ctx.shadowBlur = 8;
        } else {
          ctx.fillStyle = variant === "dark" ? "#f8fafc" : "#ffffff";
          ctx.shadowColor =
            variant === "dark" ? "rgba(255,255,255,0.45)" : "rgba(185, 28, 28, 0.22)";
          ctx.shadowBlur = variant === "dark" ? 6 : 4;
        }

        if (p.isStar) {
          // Destello de 4 puntas
          ctx.translate(p.x, p.y);
          ctx.rotate(tick * 0.01 + p.phase);
          ctx.beginPath();
          const outer = p.r * 1.55;
          const inner = p.r * 0.42;
          for (let i = 0; i < 8; i++) {
            const rad = i % 2 === 0 ? outer : inner;
            const ang = (i * Math.PI) / 4;
            if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
            else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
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
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="christmas-snowfall-overlay pointer-events-none fixed inset-0 z-[35]"
    />
  );
}

// Alias de compatibilidad
export const ChristmasSnowfall = ChristmasSnowCanvas;

const BULB_COLORS = [
  { fill: "#ef4444", hot: "#fecaca", glow: "rgba(239,68,68,0.92)", cls: "christmas-bulb-a" },
  { fill: "#fbbf24", hot: "#fef9c3", glow: "rgba(251,191,36,0.95)", cls: "christmas-bulb-b" },
  { fill: "#22c55e", hot: "#bbf7d0", glow: "rgba(34,197,94,0.92)", cls: "christmas-bulb-a" },
  { fill: "#38bdf8", hot: "#e0f2fe", glow: "rgba(56,189,248,0.9)", cls: "christmas-bulb-b" },
  { fill: "#f43f5e", hot: "#ffe4e6", glow: "rgba(244,63,94,0.92)", cls: "christmas-bulb-a" },
  { fill: "#fde047", hot: "#ffffff", glow: "rgba(253,224,71,0.95)", cls: "christmas-bulb-b" },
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
            viewBox="0 0 240 42"
            className="h-[30px] sm:h-[34px] w-[220px] sm:w-[240px] shrink-0 overflow-visible"
            fill="none"
          >
            {/* Guirnalda de pino en dos tonos */}
            <path
              d="M0 4 Q 30 16 60 6 T 120 6 T 180 6 T 240 4"
              stroke="#0f3d21"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M0 4 Q 30 16 60 6 T 120 6 T 180 6 T 240 4"
              stroke="#15803d"
              strokeWidth="2.2"
              strokeDasharray="2 4"
              strokeLinecap="round"
            />
            <circle cx="60" cy="7" r="2.2" fill="#dc2626" />
            <circle cx="180" cy="7" r="2.2" fill="#dc2626" />
            {BULB_COLORS.map((bulb, i) => {
              const x = 20 + i * 40;
              const wireY = i % 2 === 0 ? 10 : 8;
              return (
                <g key={i} className={bulb.cls} style={{ color: bulb.glow }}>
                  {/* Halo de luz */}
                  <circle cx={x} cy={wireY + 13} r="10.5" fill={bulb.glow} opacity="0.24" />
                  {/* Casquillo metálico */}
                  <rect x={x - 3.2} y={wireY - 1} width="6.4" height="5.2" rx="1.2" fill="#92400e" />
                  <rect x={x - 2.3} y={wireY - 2.2} width="4.6" height="2" rx="1" fill="#fde68a" />
                  {/* Bombita */}
                  <path
                    d={`M${x} ${wireY + 4} C${x + 6} ${wireY + 6.5} ${x + 5.6} ${wireY + 15.5} ${x} ${wireY + 19} C${x - 5.6} ${wireY + 15.5} ${x - 6} ${wireY + 6.5} ${x} ${wireY + 4} Z`}
                    fill={bulb.fill}
                  />
                  {/* Filamento brillante */}
                  <ellipse cx={x} cy={wireY + 11.5} rx="2.2" ry="3.6" fill={bulb.hot} opacity="0.85" />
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
 * Papá Noel volando en su trineo con renos y estela mágica dorada.
 */
export function SantaSleighFlyover({ className = "" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const trailId = `trail-${uid}`;
  const coatId = `coat-${uid}`;
  const goldId = `gold-${uid}`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-2 sm:top-3 overflow-hidden select-none z-[5] ${className}`}
    >
      <div className="santa-sleigh-flight flex items-center w-max">
        <svg
          viewBox="0 0 360 92"
          className="h-14 sm:h-20 w-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]"
          fill="none"
        >
          <defs>
            <linearGradient id={trailId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#fde68a" stopOpacity="0" />
              <stop offset="65%" stopColor="#fde68a" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.92" />
            </linearGradient>
            <linearGradient id={coatId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#991b1b" />
            </linearGradient>
            <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="50%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>

          {/* Estela mágica de polvo de estrellas */}
          <path d="M4 62 Q 52 52 98 60" stroke={`url(#${trailId})`} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M18 70 Q 62 63 102 66" stroke={`url(#${trailId})`} strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
          <circle cx="24" cy="57" r="2.2" fill="#fde68a" className="christmas-bulb-a" />
          <circle cx="46" cy="67" r="1.8" fill="#ffffff" className="christmas-bulb-b" />
          <circle cx="68" cy="54" r="2.4" fill="#fbbf24" className="christmas-bulb-a" />
          <path d="M84 58 L86 62 L90 63 L86 64 L84 68 L82 64 L78 63 L82 62 Z" fill="#fef08a" className="christmas-bulb-b" />

          {/* Bolsa de regalos en el trineo */}
          <ellipse cx="114" cy="48" rx="14" ry="13" fill="#15803d" />
          <rect x="103" y="34" width="11" height="10" rx="2" transform="rotate(-12 103 34)" fill="#fbbf24" />
          <rect x="115" y="32" width="10" height="10" rx="2" transform="rotate(10 115 32)" fill="#ef4444" />
          <path d="M108 35 V44 M104 39 H113" stroke="#dc2626" strokeWidth="1.6" />

          {/* Papá Noel saludando */}
          <circle cx="136" cy="34" r="7.5" fill="#fed7aa" />
          {/* Barba blanca */}
          <path d="M129 36 C129 45 143 45 143 36 C140 39 132 39 129 36 Z" fill="#ffffff" />
          {/* Gorro de Papá Noel al viento */}
          <path d="M128 31 C128 22 138 19 144 25 L139 30 Z" fill={`url(#${coatId})`} />
          <rect x="128" y="29" width="15" height="3.5" rx="1.7" fill="#ffffff" />
          <circle cx="127" cy="24" r="2.5" fill="#ffffff" />
          {/* Torso y brazo levantado */}
          <path d="M124 55 C124 41 146 41 148 55 Z" fill={`url(#${coatId})`} />
          <path d="M142 44 L154 33" stroke={`url(#${coatId})`} strokeWidth="5.5" strokeLinecap="round" />
          <circle cx="155" cy="32" r="2.8" fill="#ffffff" />

          {/* Trineo dorado y carmesí */}
          <path d="M96 52 C100 66 154 68 164 52 C154 46 146 53 136 53 C122 53 108 43 96 52 Z" fill={`url(#${coatId})`} stroke="#fde68a" strokeWidth="1.8" />
          {/* Patines del trineo */}
          <path d="M90 73 H158 C168 73 174 66 170 60" stroke={`url(#${goldId})`} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M112 63 L108 73 M144 63 L148 73" stroke={`url(#${goldId})`} strokeWidth="2.5" strokeLinecap="round" />

          {/* Riendas doradas */}
          <path d="M162 49 Q 222 44 294 40" stroke="#fde68a" strokeWidth="1.4" strokeDasharray="3 2" opacity="0.9" />
          <path d="M162 53 Q 204 52 246 48" stroke="#fde68a" strokeWidth="1.2" opacity="0.8" />

          {/* Reno trasero (en vuelo) */}
          <g transform="translate(208, 30)">
            <ellipse cx="28" cy="24" rx="16" ry="8.5" fill="#92400e" />
            <path d="M38 20 L46 10" stroke="#92400e" strokeWidth="7" strokeLinecap="round" />
            <circle cx="48" cy="10" r="5.5" fill="#a16207" />
            <path d="M46 5 L43 -2 M49 5 L53 -1" stroke="#fde68a" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M16 27 L6 35 M38 27 L49 34 M20 29 L14 39 M34 29 L41 40" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
            <path d="M35 16 L43 22" stroke="#dc2626" strokeWidth="2.5" strokeLinecap="round" />
          </g>

          {/* Reno líder Rodolfo (adelante con nariz roja iluminada) */}
          <g transform="translate(268, 22)">
            <ellipse cx="29" cy="25" rx="17" ry="9" fill="#b45309" />
            <path d="M40 21 L49 10" stroke="#b45309" strokeWidth="7.5" strokeLinecap="round" />
            <circle cx="51" cy="10" r="6" fill="#d97706" />
            {/* Astas */}
            <path d="M49 5 L45 -3 M47 1 L42 0 M53 5 L58 -3" stroke="#fef3c7" strokeWidth="2" strokeLinecap="round" />
            {/* Bufanda */}
            <path d="M37 16 L46 23" stroke="#16a34a" strokeWidth="2.8" strokeLinecap="round" />
            {/* Patas saltando */}
            <path d="M16 28 L5 36 M40 28 L53 33 M21 30 L14 40 M36 30 L44 41" stroke="#92400e" strokeWidth="3.2" strokeLinecap="round" />
            {/* Nariz luminosa de Rodolfo */}
            <circle cx="58" cy="11" r="7" fill="rgba(239,68,68,0.35)" className="christmas-rudolph-glow" />
            <circle cx="58" cy="11" r="3.4" fill="#ef4444" className="christmas-rudolph-glow" />
            <circle cx="57" cy="10" r="1" fill="#fecaca" />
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
  const treeBack = mode === "dark" ? "rgba(6, 29, 20, 0.72)" : "rgba(11, 56, 37, 0.45)";
  const treeFront = mode === "dark" ? "rgba(9, 43, 29, 0.9)" : "rgba(15, 76, 49, 0.65)";
  const snowHill = mode === "dark" ? "rgba(255, 255, 255, 0.14)" : "rgba(255, 253, 248, 0.88)";

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 110"
      preserveAspectRatio="none"
      className="pointer-events-none absolute bottom-0 left-0 right-0 h-16 sm:h-24 w-full select-none z-[2]"
      fill="none"
    >
      {/* Pinos traseros */}
      <path
        d="M20 110 L42 52 L64 110 M85 110 L114 38 L143 110 M180 110 L205 56 L230 110 M960 110 L988 46 L1016 110 M1038 110 L1072 34 L1106 110 M1125 110 L1154 50 L1183 110"
        fill={treeBack}
      />
      {/* Pinos frontales */}
      <path
        d="M52 110 L78 58 L104 110 M132 110 L160 66 L188 110 M995 110 L1022 60 L1049 110 M1090 110 L1120 62 L1150 110"
        fill={treeFront}
      />
      {/* Colina suave de nieve en primer plano */}
      <path
        d="M0 92 Q 190 68 380 90 T 760 88 T 1200 84 L 1200 110 L 0 110 Z"
        fill={snowHill}
      />
    </svg>
  );
}

/**
 * Gorro navideño 3D curvo diseñado para calzar sobre el arco superior de globos circulares / logos.
 */
export function SantaHatBadge({ className = "w-14 h-10" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const velvetId = `hat-velvet-${uid}`;
  const furId = `hat-fur-${uid}`;
  const pomId = `hat-pom-${uid}`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 68"
      className={`pointer-events-none select-none drop-shadow-[0_4px_5px_rgba(0,0,0,0.34)] ${className}`}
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
          <stop offset="70%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <radialGradient id={pomId} cx="0.35" cy="0.35" r="0.65">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </radialGradient>
      </defs>

      {/* Cuerpo curvo de terciopelo rojo cayendo hacia la derecha */}
      <path
        d="M14 52 C18 22 44 6 70 12 C84 16 90 28 84 35 C78 30 72 28 69 32 C74 37 78 44 82 50 C60 40 36 41 14 52 Z"
        fill={`url(#${velvetId})`}
      />
      {/* Pliegue y luz de tela */}
      <path
        d="M25 41 C31 23 47 13 65 15"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M62 24 C67 28 69 36 69 44"
        stroke="rgba(127,29,29,0.45)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Sombra sutil del borde sobre el globo */}
      <path
        d="M10 57 Q50 39 88 57"
        stroke="rgba(15,23,42,0.28)"
        strokeWidth="5"
        strokeLinecap="round"
      />

      {/* Borde curvo afelpado que abraza el arco del globo */}
      <path
        d="M9 53 C22 44 35 40 50 40 C65 40 78 44 89 53 C92 56 90 61 85 60 C72 52 61 49 50 49 C39 49 27 52 14 60 C9 61 6 56 9 53 Z"
        fill={`url(#${furId})`}
      />
      {/* Textura mullida */}
      <circle cx="18" cy="52" r="4.8" fill="#ffffff" />
      <circle cx="31" cy="46" r="5" fill="#ffffff" />
      <circle cx="44" cy="43.5" r="5.2" fill="#ffffff" />
      <circle cx="57" cy="44" r="5.1" fill="#ffffff" />
      <circle cx="70" cy="47" r="5" fill="#ffffff" />
      <circle cx="82" cy="52" r="4.6" fill="#ffffff" />

      {/* Pompón esponjoso */}
      <circle cx="86" cy="34" r="8.2" fill={`url(#${pomId})`} />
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
      {/* Astas */}
      <path d="M31 32 C24 22 20 14 23 7 M25 22 L15 19 M27 16 L33 10" stroke="#fde68a" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M65 32 C72 22 76 14 73 7 M71 22 L81 19 M69 16 L63 10" stroke="#fde68a" strokeWidth="4.2" strokeLinecap="round" />
      {/* Luces en las astas */}
      <circle cx="15" cy="19" r="3.4" fill="#ef4444" className="christmas-bulb-a" style={{ color: "rgba(239,68,68,0.9)" }} />
      <circle cx="33" cy="10" r="3.2" fill="#fbbf24" className="christmas-bulb-b" style={{ color: "rgba(251,191,36,0.9)" }} />
      <circle cx="63" cy="10" r="3.2" fill="#22c55e" className="christmas-bulb-a" style={{ color: "rgba(34,197,94,0.9)" }} />
      <circle cx="81" cy="19" r="3.4" fill="#38bdf8" className="christmas-bulb-b" style={{ color: "rgba(56,189,248,0.9)" }} />
      {/* Orejas */}
      <ellipse cx="24" cy="39" rx="9" ry="5" transform="rotate(-22 24 39)" fill="#78350f" />
      <ellipse cx="24" cy="39" rx="5.5" ry="2.8" transform="rotate(-22 24 39)" fill="#fcd34d" opacity="0.6" />
      <ellipse cx="72" cy="39" rx="9" ry="5" transform="rotate(22 72 39)" fill="#78350f" />
      <ellipse cx="72" cy="39" rx="5.5" ry="2.8" transform="rotate(22 72 39)" fill="#fcd34d" opacity="0.6" />
      {/* Bufanda */}
      <path d="M28 71 C35 80 61 80 68 71 L65 86 C55 89 41 89 31 86 Z" fill="#dc2626" />
      <path d="M55 75 L64 88 L56 90 L48 77 Z" fill="#15803d" />
      <path d="M33 76 H63" stroke="#fde68a" strokeWidth="2.5" strokeDasharray="5 4" strokeLinecap="round" />
      {/* Cabeza */}
      <ellipse cx="48" cy="49" rx="21.5" ry="20.5" fill={`url(#${furId})`} />
      {/* Hocico */}
      <ellipse cx="48" cy="59" rx="15" ry="11.5" fill="#fef3c7" />
      {/* Ojos */}
      <circle cx="39" cy="44" r="3.4" fill="#1c1917" />
      <circle cx="40.2" cy="42.8" r="1.2" fill="#ffffff" />
      <circle cx="57" cy="44" r="3.4" fill="#1c1917" />
      <circle cx="58.2" cy="42.8" r="1.2" fill="#ffffff" />
      {/* Sonrisa */}
      <path d="M42 64 Q48 69 54 64" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
      {/* Nariz luminosa de Rodolfo */}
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
      {/* Orejas puntiagudas */}
      <path d="M27 48 L12 40 L24 56 Z" fill="#fdba74" />
      <path d="M69 48 L84 40 L72 56 Z" fill="#fdba74" />
      {/* Cuello festivo */}
      <path d="M27 72 C34 83 62 83 69 72 L73 91 H23 Z" fill="#15803d" />
      <path d="M29 71 L38 79 L44 72 L52 79 L58 72 L67 71 Z" fill="#dc2626" />
      <circle cx="48" cy="84" r="2.8" fill="#fbbf24" />
      {/* Cara */}
      <circle cx="48" cy="52" r="21" fill="#fed7aa" />
      {/* Mejillas rosadas */}
      <ellipse cx="34" cy="57" rx="4.2" ry="2.5" fill="#fb7185" opacity="0.58" />
      <ellipse cx="62" cy="57" rx="4.2" ry="2.5" fill="#fb7185" opacity="0.58" />
      {/* Ojos */}
      <circle cx="40" cy="49" r="3" fill="#1c1917" />
      <circle cx="41" cy="48" r="1" fill="#ffffff" />
      <circle cx="56" cy="49" r="3" fill="#1c1917" />
      <circle cx="57" cy="48" r="1" fill="#ffffff" />
      {/* Sonrisa */}
      <path d="M41 59 Q48 66 55 59" stroke="#9a3412" strokeWidth="2.4" strokeLinecap="round" />
      {/* Gorro de duende */}
      <path d="M26 39 C29 19 48 11 72 13 C64 21 67 31 70 39 Z" fill={`url(#${hatId})`} />
      <path d="M26 39 C36 33 60 33 70 39 C64 43 32 43 26 39 Z" fill="#dc2626" />
      <path d="M28 39 L34 45 L41 39 L48 45 L55 39 L62 45 L68 39" fill="#dc2626" />
      {/* Cascabel dorado */}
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
        fill="rgba(255,255,255,0.95)"
      />
      <path
        d="M0 9 C14 16 30 5 48 11 C66 19 84 7 104 12 C124 18 140 5 160 12 C180 20 196 8 216 13 C236 19 254 4 270 10 C286 17 304 18 320 10"
        stroke="rgba(186,230,253,0.75)"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function ChristmasCandyDivider({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`christmas-candy-bar h-2 w-full rounded-full shadow-xs ${className}`} />;
}
