import type { CSSProperties } from "react";

/** Breathing hexagon — ghost state. */
export function PresenceHex({ breathing = true }: { breathing?: boolean }) {
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden>
      <path
        d="M48 4 L86 26 L86 70 L48 92 L10 70 L10 26 Z"
        fill="var(--surface)"
        stroke="var(--hairline-2)"
        strokeWidth="1.5"
        style={
          breathing
            ? { animation: "breathe 2.4s var(--ease) infinite alternate" }
            : undefined
        }
      />
      <style>{`@keyframes breathe{from{opacity:.45}to{opacity:1}}`}</style>
    </svg>
  );
}

/** Three staggered ember rings — HexPulse / visible loop. */
export function HexRing({ loop = false }: { loop?: boolean }) {
  const delay = (i: number) => ({ animationDelay: `${i * 200}ms` });
  const anim = loop ? "ring 3s var(--ease) infinite" : "ring var(--dur-pulse) var(--ease) both";
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden className="absolute inset-0">
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d="M48 4 L86 26 L86 70 L48 92 L10 70 L10 26 Z"
          fill="none"
          stroke="var(--ember)"
          strokeWidth="1.5"
          style={{ ...delay(i), animation: anim, transformOrigin: "center" }}
        />
      ))}
      <style>{`@keyframes ring{0%{transform:scale(1);opacity:.4}100%{transform:scale(1.6);opacity:0}}`}</style>
    </svg>
  );
}

const MESH = ["--ember", "--jade", "--sand", "--slate", "--rust", "--moss"] as const;

function hash(seed: string): number {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** Hexagon-masked two-color mesh avatar. Never an <img>. */
export function GhostAvatar({
  seed,
  size = 40,
  initials,
}: {
  seed: string;
  size?: 32 | 40 | 64 | 80;
  initials: string;
}) {
  const h = hash(seed);
  const c1 = `var(${MESH[h % MESH.length]})`;
  const c2 = `var(${MESH[(h >> 3) % MESH.length]})`;
  const id = `ga-${seed.replace(/[^a-z0-9]/gi, "")}-${size}`;
  const style: CSSProperties = { width: size, height: size };
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" style={style} aria-hidden>
      <defs>
        <radialGradient id={id} cx="30%" cy="30%" r="90%">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <path d="M32 2 L58 17 L58 47 L32 62 L6 47 L6 17 Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        <rect width="64" height="64" fill={`url(#${id})`} />
      </g>
      <path d="M32 2 L58 17 L58 47 L32 62 L6 47 L6 17 Z" fill="none" stroke="var(--hairline-2)" strokeWidth="1" />
      <text
        x="32"
        y="36"
        textAnchor="middle"
        fontFamily="var(--font-mono)"
        fontSize="11"
        fill="var(--ink)"
      >
        {initials}
      </text>
    </svg>
  );
}
