import { useEffect, useState } from "react";

/** Mono MM:SS ticking every second. */
export function SessionTimer({ expiresAt }: { expiresAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.floor((expiresAt - now) / 1000));
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <span className="t-mono" style={{ fontSize: 13, color: "var(--ember)" }}>
      {mm}:{ss}
    </span>
  );
}

const BUCKET_FILL: Record<string, number> = {
  "0.5 km": 20,
  "1 km": 40,
  "2 km": 60,
  "3+ km": 100,
};

/** 120x4 distance bar, bucketed only. */
export function DistanceRule({ bucket }: { bucket: string }) {
  const pct = BUCKET_FILL[bucket] ?? 20;
  return (
    <svg width="120" height="4" aria-hidden>
      <rect width="120" height="4" fill="var(--hairline)" />
      <rect width={(120 * pct) / 100} height="4" fill="var(--ember)" opacity="0.6" />
      <rect x={(120 * pct) / 100 - 4} width="4" height="4" fill="var(--ember)" />
    </svg>
  );
}

/** Mono line, matched tokens underlined in ember. */
export function TagLine({
  text,
  matched,
}: {
  text: string;
  matched: string[];
}) {
  const parts = text.split(/(→|,)/);
  return (
    <span className="t-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
      {parts.map((p, i) =>
        matched.some((m) => p.includes(m)) ? (
          <span key={i} style={{ color: "var(--ink)", borderBottom: "1px solid var(--ember)" }}>
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </span>
  );
}
