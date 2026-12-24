import { useState } from "react";
import { GhostAvatar } from "../components/hex";
import { Chip, SectionLabel } from "../components/ui";
import type { Profile } from "../../lib/types";
import * as api from "../../lib/api";

export function ProfileScreen({
  profile,
  onChange,
  onBack,
}: {
  profile: Profile;
  onChange: (p: Profile) => void;
  onBack: () => void;
}) {
  const [seedDev, setSeedDev] = useState(false);

  const toggleTag = (kind: "values" | "passions", tag: string) => {
    const list = profile[kind];
    const next = list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag];
    const patch = { ...profile, [kind]: next };
    onChange(patch);
    void api.saveProfile(patch);
  };

  return (
    <div className="enter flex h-full flex-col px-5" style={{ minHeight: "100dvh" }}>
      <header className="flex items-center gap-3" style={{ height: 56 }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 15 }}>
          ‹
        </button>
        <span className="t-display" style={{ fontSize: 20 }}>
          Profile
        </span>
      </header>

      <div className="flex flex-col items-center gap-2" style={{ marginTop: 16 }}>
        <GhostAvatar seed={profile.avatar_seed} size={80} initials={profile.trade.slice(0, 2).toUpperCase()} />
      </div>

      <div className="mt-8 flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <SectionLabel>Trade</SectionLabel>
          <input
            value={profile.trade}
            onChange={(e) => {
              const patch = { ...profile, trade: e.target.value };
              onChange(patch);
              void api.saveProfile(patch);
            }}
            className="t-ui outline-none"
            style={{ background: "transparent", border: "none", borderBottom: "1px solid var(--hairline-2)", borderRadius: 2, padding: "8px 0", fontSize: 15, color: "var(--ink)" }}
          />
        </div>

        <div className="flex flex-col gap-2">
          <SectionLabel>Values</SectionLabel>
          <div className="grid grid-cols-2 gap-1">
            {["climate", "craft", "community", "curiosity", "fairness", "independence", "mentoring", "privacy"].map((v) => (
              <Chip key={v} selected={profile.values.includes(v)} onClick={() => toggleTag("values", v)}>
                {v}
              </Chip>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <SectionLabel>Passions</SectionLabel>
          <div className="grid grid-cols-2 gap-1">
            {["design", "startups", "film", "music", "food", "surfing", "gaming", "writing"].map((v) => (
              <Chip key={v} selected={profile.passions.includes(v)} onClick={() => toggleTag("passions", v)}>
                {v}
              </Chip>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <SectionLabel>Intent</SectionLabel>
          <div className="t-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
            {profile.intent}
          </div>
        </div>
      </div>

      <div className="mt-10 flex flex-col gap-3 pb-10">
        <button className="t-ui" style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 13, textAlign: "left" }}>
          Privacy
        </button>
        <button className="t-ui" style={{ background: "none", border: "none", color: "var(--danger)", fontSize: 13, textAlign: "left" }}>
          Delete account
        </button>

        {import.meta.env.DEV && (
          <button
            className="t-ui"
            onClick={() => {
              setSeedDev(true);
              fetch("/api/dev/seed", { method: "POST" }).catch(() => {});
            }}
            style={{ marginTop: 16, background: "none", border: "1px solid var(--hairline)", color: "var(--muted)", fontSize: 13, padding: "10px 14px", borderRadius: 0 }}
          >
            {seedDev ? "Seeded (local dev)" : "Seed demo data around me"}
          </button>
        )}
      </div>
    </div>
  );
}
