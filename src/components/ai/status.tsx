"use client";

import { useWriting, type ModelStatus } from "./context";

const descriptions: Record<ModelStatus, string> = {
  checking: "Checking…", key: "Key required", off: "Not connected", synced: "Model synced", unavailable: "Not synced",
};

export function Light({ status, label, title }: { status: ModelStatus; label?: string; title?: string }) {
  return <span className="writer-state" data-status={status} title={title} role="status">
    <span className="writer-lamp" aria-hidden="true" />{label ?? descriptions[status]}
  </span>;
}

export function ModelLight() {
  const { active } = useWriting();
  return <span className="writer-state" data-status={active.status} title={`${active.detail}${active.model ? ` · ${active.model}` : ""}`}>
    <span className="writer-lamp" aria-hidden="true" /><span className="sr-only">{descriptions[active.status]}</span>
  </span>;
}
