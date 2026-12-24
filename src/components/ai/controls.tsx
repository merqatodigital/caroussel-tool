"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { ArtDialog } from "@/components/artwork/ui";
import { providerNames, rateSummary } from "@/lib/ai/models";
import { useWriting } from "./context";
import { ModelDesk } from "./model-desk";
import { Light } from "./status";
import { ModelMark } from "./mark";

export function ModelDialog({ onClose }: { onClose: () => void }) {
  const { saving } = useWriting();
  return <ArtDialog label="AI models" className="writer-dialog" locked={saving} onClose={onClose}><ModelDesk onClose={onClose}/></ArtDialog>;
}

export function WriterControl({ disabled = false }: { disabled?: boolean }) {
  const { active } = useWriting();
  const [change, setChange] = useState(false);
  const ready = active.status === "synced";
  return <>
    <button type="button" disabled={disabled} className="writer-control" onClick={() => setChange(true)} aria-label="Choose writing model">
      <div className="writer-control-top">
        <span className="eyebrow">Writing model</span><Light status={active.status} />
      </div>
      <div className="writer-control-body">
        <ModelMark owner={active.info?.owner ?? active.provider} size={22} />
        <div><strong>{active.info?.name || active.model || "Draft from your notes"}</strong>
          <small>{ready && active.info ? `${providerNames[active.provider]} · ${rateSummary(active.info)}` : active.status === "off" ? "Set up OpenRouter or Ollama" : active.detail}</small>
        </div>
        <ChevronRight size={16} />
      </div>
    </button>
    {change && <ModelDialog onClose={() => setChange(false)} />}
  </>;
}
