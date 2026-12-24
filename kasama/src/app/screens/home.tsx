import { useEffect, useRef, useState } from "react";
import { GhostAvatar, HexRing, PresenceHex } from "../components/hex";
import { DistanceRule, SessionTimer, TagLine } from "../components/feedback";
import { PrimaryButton, Segmented, SectionLabel } from "../components/ui";
import * as api from "../../lib/api";
import { cellFromCoords, devCoords } from "../../lib/h3";
import type { NearbyMatch } from "../../lib/types";

const DURATIONS = ["30 min", "60 min", "120 min"];

export function Home({
  visible,
  setVisible,
  onOpenMatch,
  pulse,
  onPulseDone,
}: {
  visible: boolean;
  setVisible: (v: boolean) => void;
  onOpenMatch: (m: NearbyMatch) => void;
  pulse: boolean;
  onPulseDone: () => void;
}) {
  const [duration, setDuration] = useState("60 min");
  const [expiresAt, setExpiresAt] = useState(0);
  const [matches, setMatches] = useState<NearbyMatch[]>([]);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (pulse) {
      const t = setTimeout(onPulseDone, 900);
      return () => clearTimeout(t);
    }
  }, [pulse, onPulseDone]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const tick = async () => {
      const list = await api.nearby();
      if (!cancelled) setMatches(list);
    };
    tick();
    timerRef.current = window.setInterval(tick, 5000);
    return () => {
      cancelled = true;
      clearInterval(timerRef.current);
    };
  }, [visible]);

  const goVisible = async () => {
    const { lat, lng } = await devCoords();
    const cell = cellFromCoords(lat, lng);
    const exp = await api.goVisible(parseInt(duration), cell);
    setExpiresAt(exp * 1000);
    setVisible(true);
  };

  const leave = async () => {
    await api.leaveSilently();
    setVisible(false);
    setMatches([]);
  };

  return (
    <div className="flex h-full flex-col px-5" style={{ minHeight: "100dvh" }}>
      <header className="flex items-center justify-between" style={{ height: 56 }}>
        <span className="t-display" style={{ fontSize: 20, color: "var(--ink)" }}>
          Kasama
        </span>
        <button
          aria-label="Settings"
          onClick={() => window.dispatchEvent(new CustomEvent("kasama:profile"))}
          style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 18 }}
        >
          ◦
        </button>
      </header>

      <div className="flex flex-col items-center" style={{ marginTop: 40 }}>
        <div className="relative" style={{ width: 96, height: 96 }}>
          <PresenceHex breathing={!visible} />
          {visible && <HexRing loop />}
          {pulse && (
            <div className="absolute inset-0">
              <HexRing />
            </div>
          )}
        </div>

        {!visible ? (
          <>
            <h1 className="t-display" style={{ fontSize: 24, marginTop: 24 }}>
              You&rsquo;re a ghost
            </h1>
            <p className="t-ui" style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
              Not visible to anyone
            </p>
            <div style={{ marginTop: 48, width: "100%" }}>
              <PrimaryButton onClick={goVisible}>Go Visible</PrimaryButton>
            </div>
            <div style={{ marginTop: 24 }}>
              <Segmented options={DURATIONS} value={duration} onChange={setDuration} />
            </div>
          </>
        ) : (
          <>
            <div style={{ marginTop: 8 }}>
              <SessionTimer expiresAt={expiresAt} />
            </div>
            <p className="t-ui" style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
              Visible to nearby Kasama
            </p>
          </>
        )}
      </div>

      <div style={{ marginTop: visible ? 32 : 40 }}>
        <div className="flex items-baseline justify-between">
          <SectionLabel>{visible ? `Nearby · ${matches.length}` : "Nearby Kasama"}</SectionLabel>
          <span className="t-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
            {visible ? "" : "—"}
          </span>
        </div>
      </div>

      {visible && matches.length === 0 && (
        <p className="t-ui" style={{ fontSize: 15, color: "var(--muted)", marginTop: 16 }}>
          No nearby Kasama right now.
        </p>
      )}

      {visible && matches.length > 0 && (
        <div className="mt-2">
          {matches.map((m, i) => {
            const matched = [...m.shared_values, ...m.shared_passions];
            return (
              <div
                key={m.profile_id}
                className="flex items-center gap-3 cursor-pointer"
                style={{ height: 72, borderBottom: "1px solid var(--hairline)" }}
                onClick={() => onOpenMatch(m)}
              >
                <GhostAvatar seed={m.avatar_seed} size={40} initials={m.trade.slice(0, 2).toUpperCase()} />
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between">
                    <span className="t-ui" style={{ fontSize: 15 }}>
                      {m.trade}
                    </span>
                    <span className="t-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
                      {m.distance_bucket}
                    </span>
                  </div>
                  <div className="truncate">
                    <TagLine
                      text={[
                        m.shared_values.length ? `both value → ${m.shared_values.join(", ")}` : "",
                        m.shared_passions.length ? `both passion → ${m.shared_passions.join(", ")}` : "",
                        m.shared_intent ? `both intent` : "",
                      ]
                        .filter(Boolean)
                        .join(" / ")}
                      matched={matched}
                    />
                  </div>
                </div>
              </div>
            );
          })}
          <div style={{ marginTop: 8 }}>
            <DistanceRule bucket={matches[0]?.distance_bucket ?? "0.5 km"} />
          </div>
        </div>
      )}

      {visible && (
        <button
          onClick={leave}
          className="t-ui"
          style={{
            margin: "24px auto 32px",
            background: "none",
            border: "none",
            color: "var(--danger)",
            fontSize: 13,
          }}
        >
          Leave Silently
        </button>
      )}
      <div style={{ height: 24 }} />
    </div>
  );
}
