"use client";

import confetti from "canvas-confetti";

export function triggerChristmasConfetti() {
  if (typeof window === "undefined") return;
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    confetti({
      particleCount: 28,
      spread: 62,
      startVelocity: 26,
      gravity: 0.9,
      scalar: 0.85,
      origin: { y: 0.72 },
      colors: ["#dc2626", "#16a34a", "#fbbf24", "#ffffff"],
      disableForReducedMotion: true,
    });
  } catch {
    // Decorativo: ignorar si el navegador bloquea canvas
  }
}

const BULB_COLORS = [
  { fill: "#ef4444", glow: "rgba(239,68,68,0.85)", cls: "christmas-bulb-a" },
  { fill: "#fbbf24", glow: "rgba(251,191,36,0.88)", cls: "christmas-bulb-b" },
  { fill: "#22c55e", glow: "rgba(34,197,94,0.85)", cls: "christmas-bulb-a" },
  { fill: "#38bdf8", glow: "rgba(56,189,248,0.82)", cls: "christmas-bulb-b" },
  { fill: "#f43f5e", glow: "rgba(244,63,94,0.85)", cls: "christmas-bulb-a" },
  { fill: "#fde047", glow: "rgba(253,224,71,0.9)", cls: "christmas-bulb-b" },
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
            viewBox="0 0 240 34"
            className="h-[26px] sm:h-[30px] w-[220px] sm:w-[240px] shrink-0 overflow-visible"
            fill="none"
          >
            {/* Cable y guirnalda de pino */}
            <path
              d="M0 4 Q 30 14 60 5 T 120 5 T 180 5 T 240 4"
              stroke="#14532d"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M0 4 Q 30 14 60 5 T 120 5 T 180 5 T 240 4"
              stroke="#1f6f43"
              strokeWidth="1.2"
              strokeDasharray="3 5"
              strokeLinecap="round"
            />
            {/* Pequeñas hojas de muérdago sobre la guía */}
            <circle cx="60" cy="6" r="2" fill="#dc2626" />
            <circle cx="180" cy="6" r="2" fill="#dc2626" />
            {BULB_COLORS.map((bulb, i) => {
              const x = 20 + i * 40;
              const wireY = i % 2 === 0 ? 9 : 7;
              return (
                <g key={i} className={bulb.cls} style={{ color: bulb.glow }}>
                  {/* Casquillo */}
                  <rect x={x - 3} y={wireY - 1} width="6" height="5" rx="1.2" fill="#b45309" />
                  <rect x={x - 2.2} y={wireY - 2.2} width="4.4" height="2" rx="1" fill="#fde68a" />
                  {/* Bombita */}
                  <path
                    d={`M${x} ${wireY + 4} C${x + 5.5} ${wireY + 6} ${x + 5.2} ${wireY + 14.5} ${x} ${wireY + 17.5} C${x - 5.2} ${wireY + 14.5} ${x - 5.5} ${wireY + 6} ${x} ${wireY + 4} Z`}
                    fill={bulb.fill}
                  />
                  {/* Brillo interior */}
                  <ellipse cx={x - 1.3} cy={wireY + 9.5} rx="1.2" ry="2.6" fill="rgba(255,255,255,0.72)" />
                </g>
              );
            })}
          </svg>
        ))}
      </div>
    </div>
  );
}

const SNOWFLAKES = [
  { left: "4%", delay: "0s", dur: "11s", size: 13, drift: "christmas-flake-a" },
  { left: "11%", delay: "-4s", dur: "14s", size: 9, drift: "christmas-flake-b" },
  { left: "19%", delay: "-7s", dur: "12.5s", size: 15, drift: "christmas-flake-a" },
  { left: "27%", delay: "-2s", dur: "15.5s", size: 10, drift: "christmas-flake-b" },
  { left: "35%", delay: "-9s", dur: "11.5s", size: 12, drift: "christmas-flake-a" },
  { left: "44%", delay: "-5s", dur: "13.5s", size: 8, drift: "christmas-flake-b" },
  { left: "53%", delay: "-1.5s", dur: "12s", size: 14, drift: "christmas-flake-a" },
  { left: "62%", delay: "-8s", dur: "15s", size: 10, drift: "christmas-flake-b" },
  { left: "71%", delay: "-3s", dur: "11.8s", size: 13, drift: "christmas-flake-a" },
  { left: "79%", delay: "-6.5s", dur: "14.2s", size: 9, drift: "christmas-flake-b" },
  { left: "88%", delay: "-10s", dur: "12.8s", size: 15, drift: "christmas-flake-a" },
  { left: "95%", delay: "-2.5s", dur: "13.8s", size: 11, drift: "christmas-flake-b" },
] as const;

export function ChristmasSnowfall({ variant = "light" }: { variant?: "light" | "dark" }) {
  const color = variant === "dark" ? "rgba(255, 255, 255, 0.78)" : "rgba(255, 255, 255, 0.92)";
  const outline = variant === "dark" ? "rgba(253, 230, 138, 0.35)" : "rgba(185, 28, 28, 0.22)";

  return (
    <div
      aria-hidden="true"
      className="christmas-snowfall-overlay pointer-events-none fixed inset-0 z-[35] overflow-hidden select-none"
    >
      {SNOWFLAKES.map((flake, idx) => (
        <svg
          key={idx}
          viewBox="0 0 24 24"
          width={flake.size}
          height={flake.size}
          style={{
            left: flake.left,
            animationDelay: flake.delay,
            animationDuration: flake.dur,
            filter: `drop-shadow(0 1px 2px ${outline})`,
          }}
          className={`christmas-snowflake-item absolute -top-6 ${flake.drift}`}
          fill="none"
        >
          <path
            d="M12 2V22M3.34 7L20.66 17M20.66 7L3.34 17M9.5 4.2L12 6.5L14.5 4.2M9.5 19.8L12 17.5L14.5 19.8M4.6 10L7.5 9.4L6.7 6.5M19.4 14L16.5 14.6L17.3 17.5M19.4 10L16.5 9.4L17.3 6.5M4.6 14L7.5 14.6L6.7 17.5"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </div>
  );
}

export function ChristmasReindeer({ className = "w-16 h-16" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 96"
      className={`pointer-events-none select-none ${className}`}
      fill="none"
    >
      {/* Astas */}
      <path d="M31 32 C24 22 20 14 23 7 M25 22 L15 19 M27 16 L33 10" stroke="#78350f" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M65 32 C72 22 76 14 73 7 M71 22 L81 19 M69 16 L63 10" stroke="#78350f" strokeWidth="4.2" strokeLinecap="round" />
      {/* Luces en las astas */}
      <circle cx="15" cy="19" r="3.2" fill="#ef4444" className="christmas-bulb-a" />
      <circle cx="33" cy="10" r="3" fill="#fbbf24" className="christmas-bulb-b" />
      <circle cx="63" cy="10" r="3" fill="#22c55e" className="christmas-bulb-a" />
      <circle cx="81" cy="19" r="3.2" fill="#fbbf24" className="christmas-bulb-b" />
      {/* Orejas */}
      <ellipse cx="24" cy="39" rx="9" ry="5" transform="rotate(-22 24 39)" fill="#92400e" />
      <ellipse cx="24" cy="39" rx="5.5" ry="2.8" transform="rotate(-22 24 39)" fill="#fcd34d" opacity="0.55" />
      <ellipse cx="72" cy="39" rx="9" ry="5" transform="rotate(22 72 39)" fill="#92400e" />
      <ellipse cx="72" cy="39" rx="5.5" ry="2.8" transform="rotate(22 72 39)" fill="#fcd34d" opacity="0.55" />
      {/* Bufanda */}
      <path d="M28 71 C35 80 61 80 68 71 L65 86 C55 89 41 89 31 86 Z" fill="#dc2626" />
      <path d="M55 75 L64 88 L56 90 L48 77 Z" fill="#15803d" />
      <path d="M33 76 H63" stroke="#fde68a" strokeWidth="2.5" strokeDasharray="5 4" strokeLinecap="round" />
      {/* Cabeza */}
      <ellipse cx="48" cy="49" rx="22" ry="21" fill="#a16207" />
      <ellipse cx="48" cy="49" rx="20" ry="19" fill="#b45309" />
      {/* Hocico */}
      <ellipse cx="48" cy="59" rx="15" ry="11.5" fill="#fde68a" />
      {/* Ojos */}
      <circle cx="39" cy="44" r="3.4" fill="#1c1917" />
      <circle cx="40.2" cy="42.8" r="1.1" fill="#ffffff" />
      <circle cx="57" cy="44" r="3.4" fill="#1c1917" />
      <circle cx="58.2" cy="42.8" r="1.1" fill="#ffffff" />
      {/* Sonrisa */}
      <path d="M42 64 Q48 69 54 64" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
      {/* Nariz roja Rodolfo */}
      <circle cx="48" cy="56" r="6.2" fill="#dc2626" className="christmas-rudolph-glow" />
      <ellipse cx="46" cy="54" rx="2.1" ry="1.4" fill="#fca5a5" />
    </svg>
  );
}

export function ChristmasElf({ className = "w-16 h-16" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 96"
      className={`pointer-events-none select-none ${className}`}
      fill="none"
    >
      {/* Orejas puntiagudas de duende */}
      <path d="M27 48 L13 41 L24 56 Z" fill="#fdba74" />
      <path d="M69 48 L83 41 L72 56 Z" fill="#fdba74" />
      {/* Cuerpo / cuello festivo */}
      <path d="M27 72 C34 83 62 83 69 72 L73 91 H23 Z" fill="#15803d" />
      <path d="M29 71 L38 79 L44 72 L52 79 L58 72 L67 71 Z" fill="#dc2626" />
      <circle cx="48" cy="84" r="2.6" fill="#fbbf24" />
      {/* Cara */}
      <circle cx="48" cy="52" r="21" fill="#fed7aa" />
      {/* Mejillas rosadas */}
      <ellipse cx="34" cy="57" rx="4.2" ry="2.5" fill="#fb7185" opacity="0.55" />
      <ellipse cx="62" cy="57" rx="4.2" ry="2.5" fill="#fb7185" opacity="0.55" />
      {/* Ojos alegres */}
      <circle cx="40" cy="49" r="3" fill="#1c1917" />
      <circle cx="41" cy="48" r="1" fill="#ffffff" />
      <circle cx="56" cy="49" r="3" fill="#1c1917" />
      <circle cx="57" cy="48" r="1" fill="#ffffff" />
      {/* Sonrisa */}
      <path d="M41 59 Q48 66 55 59" stroke="#9a3412" strokeWidth="2.4" strokeLinecap="round" />
      {/* Gorro de duende con cascabel */}
      <path d="M26 39 C29 19 48 11 72 13 C64 21 67 31 70 39 Z" fill="#16a34a" />
      <path d="M26 39 C36 33 60 33 70 39 C64 43 32 43 26 39 Z" fill="#dc2626" />
      <path d="M28 39 L34 45 L41 39 L48 45 L55 39 L62 45 L68 39" fill="#dc2626" />
      {/* Cascabel dorado */}
      <circle cx="74" cy="14" r="5" fill="#fbbf24" className="christmas-bulb-b" />
      <circle cx="72.5" cy="12.5" r="1.4" fill="#fef9c3" />
    </svg>
  );
}

export function SantaHatBadge({ className = "w-9 h-9" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className={`pointer-events-none select-none drop-shadow-md ${className}`}
      fill="none"
    >
      <path d="M8 31 C11 16 25 8 38 14 C33 17 34 24 37 31 Z" fill="#dc2626" />
      <path d="M12 29 C14 19 23 13 33 15" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="6" y="29" width="33" height="8.5" rx="4.25" fill="#ffffff" />
      <rect x="6" y="34" width="33" height="3.5" rx="1.75" fill="#e2e8f0" opacity="0.65" />
      <circle cx="39.5" cy="14.5" r="4.8" fill="#ffffff" />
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
  return (
    <div aria-hidden="true" className={`pointer-events-none flex items-start gap-3 select-none ${className}`}>
      <svg viewBox="0 0 32 68" className="h-14 w-7 christmas-bauble-sway">
        <line x1="16" y1="0" x2="16" y2="30" stroke="#fde68a" strokeWidth="1.6" />
        <rect x="12" y="28" width="8" height="5" rx="1.5" fill="#fbbf24" />
        <circle cx="16" cy="46" r="13" fill="#dc2626" />
        <path d="M6 46 Q16 52 26 46" stroke="#fde68a" strokeWidth="2" fill="none" />
        <circle cx="12" cy="40" r="2.5" fill="rgba(255,255,255,0.45)" />
      </svg>
      <svg viewBox="0 0 32 82" className="h-16 w-7 christmas-bauble-sway-delay">
        <line x1="16" y1="0" x2="16" y2="42" stroke="#fde68a" strokeWidth="1.6" />
        <rect x="12" y="40" width="8" height="5" rx="1.5" fill="#f59e0b" />
        <circle cx="16" cy="58" r="13" fill="#fbbf24" />
        <path d="M16 50 L18 56 L24 56 L19 59 L21 65 L16 61 L11 65 L13 59 L8 56 L14 56 Z" fill="#fef3c7" />
      </svg>
      <svg viewBox="0 0 32 60" className="h-12 w-7 christmas-bauble-sway">
        <line x1="16" y1="0" x2="16" y2="24" stroke="#fde68a" strokeWidth="1.6" />
        <rect x="12" y="22" width="8" height="5" rx="1.5" fill="#fbbf24" />
        <circle cx="16" cy="40" r="12" fill="#15803d" />
        <circle cx="12" cy="35" r="2.2" fill="rgba(255,255,255,0.4)" />
        <circle cx="18" cy="43" r="1.8" fill="#fde68a" />
      </svg>
    </div>
  );
}

export function ChristmasSnowCap({ className = "w-full h-4" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 20"
      preserveAspectRatio="none"
      className={`pointer-events-none block select-none ${className}`}
      fill="none"
    >
      <path
        d="M0 0 H320 V9 C304 16 286 15 270 9 C254 3 236 17 216 12 C196 7 180 18 160 11 C140 4 124 16 104 11 C84 6 66 17 48 10 C30 4 14 14 0 8 Z"
        fill="rgba(255,255,255,0.92)"
      />
    </svg>
  );
}

export function ChristmasCandyDivider({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`christmas-candy-bar h-1.5 w-full rounded-full ${className}`} />;
}
