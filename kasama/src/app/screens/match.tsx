import { GhostAvatar } from "../components/hex";
import { Chip, PrimaryButton } from "../components/ui";
import { SectionLabel } from "../components/ui";
import type { NearbyMatch } from "../../lib/types";
import * as api from "../../lib/api";

export function MatchDetail({
  match,
  onClose,
  onConnected,
}: {
  match: NearbyMatch;
  onClose: () => void;
  onConnected: () => void;
}) {
  const shared = [
    ...match.shared_values.map((v) => ({ kind: "value", v })),
    ...match.shared_passions.map((v) => ({ kind: "passion", v })),
  ];

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end" onClick={onClose}>
      <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.5)" }} />
      <div
        className="enter relative w-full"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxHeight: "70vh",
          background: "var(--surface)",
          borderTop: "1px solid var(--hairline)",
          padding: "12px 20px 32px",
          borderRadius: 0,
        }}
      >
        <div className="mx-auto mb-6" style={{ width: 32, height: 3, background: "var(--hairline-2)" }} />

        <div className="flex flex-col items-center gap-3">
          <GhostAvatar seed={match.avatar_seed} size={64} initials={match.trade.slice(0, 2).toUpperCase()} />
          <h2 className="t-display" style={{ fontSize: 24 }}>
            {match.trade}
          </h2>
          <span className="t-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
            {match.distance_bucket} away
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <SectionLabel>Shared</SectionLabel>
          <div className="grid grid-cols-2 gap-1">
            {shared.map(({ kind, v }) => (
              <Chip key={`${kind}-${v}`} selected>
                {v}
              </Chip>
            ))}
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2">
          <SectionLabel>Why you match</SectionLabel>
          {match.shared_values.length > 0 && (
            <div className="t-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
              both value → {match.shared_values.join(", ")}
            </div>
          )}
          {match.shared_passions.length > 0 && (
            <div className="t-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
              both passion → {match.shared_passions.join(", ")}
            </div>
          )}
          {match.shared_intent && (
            <div className="t-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
              both intent → {match.shared_intent ? "collaborating" : ""}
            </div>
          )}
        </div>

        <div className="mt-6">
          <PrimaryButton
            onClick={async () => {
              await api.connect(match.profile_id);
              onConnected();
              onClose();
            }}
          >
            Connect
          </PrimaryButton>
        </div>
        <button
          onClick={onClose}
          className="t-ui"
          style={{ display: "block", margin: "16px auto 0", background: "none", border: "none", color: "var(--muted)", fontSize: 13 }}
        >
          Hide
        </button>
      </div>
    </div>
  );
}
