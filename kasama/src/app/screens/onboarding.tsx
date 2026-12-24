import { useState } from "react";
import { Chip, PrimaryButton } from "../components/ui";
import { PresenceHex } from "../components/hex";
import type { Intent } from "../../lib/types";

const VALUES = ["climate", "craft", "community", "curiosity", "fairness", "independence", "mentoring", "privacy"];
const PASSIONS = ["design", "startups", "film", "music", "food", "surfing", "gaming", "writing"];
const INTENTS: Intent[] = ["hiring", "learning", "collaborating", "social"];

export interface OnboardingResult {
  trade: string;
  values: string[];
  passions: string[];
  intent: Intent;
}

export function Onboarding({ onDone }: { onDone: (r: OnboardingResult) => void }) {
  const [step, setStep] = useState(1);
  const [trade, setTrade] = useState("");
  const [values, setValues] = useState<string[]>([]);
  const [passions, setPassions] = useState<string[]>([]);
  const [intent, setIntent] = useState<Intent>("collaborating");

  const toggle = (list: string[], set: (v: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : list.length < 5 ? [...list, v] : list);

  const canNext = step === 2 ? trade.trim().length > 0 : step === 3 ? values.length > 0 : step === 4 ? passions.length > 0 : true;

  return (
    <div className="enter flex h-full flex-col px-5 pt-5 pb-8" style={{ minHeight: "100dvh" }}>
      <div className="t-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
        {String(step).padStart(2, "0")} / 06
      </div>

      <div className="flex flex-1 flex-col justify-center gap-6">
        {step === 1 && (
          <>
            <div className="flex justify-center">
              <PresenceHex />
            </div>
            <h1 className="t-display text-center" style={{ fontSize: 32 }}>
              Kasama
            </h1>
            <p className="t-ui text-center" style={{ fontSize: 15, color: "var(--muted)" }}>
              Go visible for a moment. Find your people.
            </p>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="t-display" style={{ fontSize: 32 }}>
              What do you do?
            </h1>
            <p className="t-ui" style={{ fontSize: 15, color: "var(--muted)" }}>
              This helps the right people find you.
            </p>
            <input
              autoFocus
              value={trade}
              onChange={(e) => setTrade(e.target.value)}
              placeholder="Product designer"
              className="t-ui w-full outline-none"
              style={{
                background: "transparent",
                border: "none",
                borderBottom: "1px solid var(--hairline-2)",
                borderRadius: 2,
                padding: "12px 0",
                fontSize: 17,
                color: "var(--ink)",
              }}
            />
          </>
        )}

        {step === 3 && (
          <>
            <h1 className="t-display" style={{ fontSize: 32 }}>
              What do you value?
            </h1>
            <p className="t-ui" style={{ fontSize: 15, color: "var(--muted)" }}>
              Select up to five.
            </p>
            <div className="grid grid-cols-2 gap-1">
              {VALUES.map((v) => (
                <Chip key={v} selected={values.includes(v)} onClick={() => toggle(values, setValues, v)}>
                  {v}
                </Chip>
              ))}
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1 className="t-display" style={{ fontSize: 32 }}>
              What are you into?
            </h1>
            <p className="t-ui" style={{ fontSize: 15, color: "var(--muted)" }}>
              Select up to five.
            </p>
            <div className="grid grid-cols-2 gap-1">
              {PASSIONS.map((v) => (
                <Chip key={v} selected={passions.includes(v)} onClick={() => toggle(passions, setPassions, v)}>
                  {v}
                </Chip>
              ))}
            </div>
          </>
        )}

        {step === 5 && (
          <>
            <h1 className="t-display" style={{ fontSize: 32 }}>
              Why are you here?
            </h1>
            <p className="t-ui" style={{ fontSize: 15, color: "var(--muted)" }}>
              Pick the one that fits today.
            </p>
            <div className="flex flex-col gap-1">
              {INTENTS.map((v) => (
                <Chip key={v} selected={intent === v} onClick={() => setIntent(v)}>
                  {v[0].toUpperCase() + v.slice(1)}
                </Chip>
              ))}
            </div>
          </>
        )}

        {step === 6 && (
          <>
            <div className="flex justify-center">
              <PresenceHex />
            </div>
            <h1 className="t-display text-center" style={{ fontSize: 32 }}>
              You&rsquo;re a ghost by default.
            </h1>
            <p className="t-ui text-center" style={{ fontSize: 15, color: "var(--muted)" }}>
              Nothing shows until you tap Go Visible. Close the app and you vanish.
            </p>
          </>
        )}
      </div>

      <PrimaryButton
        disabled={step > 1 && step < 5 && !canNext}
        style={{ opacity: step > 1 && step < 5 && !canNext ? 0.4 : 1 }}
        onClick={() => {
          if (step === 6) onDone({ trade, values, passions, intent });
          else setStep((s) => s + 1);
        }}
      >
        {step === 1 ? "Begin" : step === 6 ? "Enter Kasama" : "Continue"}
      </PrimaryButton>
    </div>
  );
}
