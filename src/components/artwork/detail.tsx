/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Download, PenTool, Pencil, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { artworkDownload, downloadName, originalUrl, kindLabel, dimensions } from "@/lib/artwork";
import { ImageActions } from "@/components/image-actions";
import { fileSize, getJSON, messageOf, patchArtwork, type ArtworkFields } from "@/lib/artwork-client";
import type { AssetView } from "@/lib/types";
import { ArtDialog, ArtworkFormFields, SaveButton } from "./ui";
import { Placement } from "./placement";

type DetailProps = {
  assets: AssetView[]; asset: AssetView; order: number[]; onStep: (id: number) => void;
  onClose: () => void; onUpdate: (asset: AssetView) => void; onDelete: (id: number) => void;
  onInk: () => void; onSave: (asset: AssetView) => Promise<void>;
};

export function ArtworkDetail({ assets, asset, order, onStep, onClose, onUpdate, onDelete, onInk, onSave }: DetailProps) {
  const [mode, setMode] = useState<"info" | "edit" | "place" | "delete" | "logo">("info");
  const [zoomed, setZoomed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [changes, setChanges] = useState<ArtworkFields>(asset);
  const [saved, setSaved] = useState("");
  const [requested, setRequested] = useState(false);
  const index = order.indexOf(asset.id);
  const origin = { studio: "Studio collection", ink: "Photo to ink", upload: "Uploaded artwork" }[asset.source];
  const canPrint = asset.kind === "photo";

  useEffect(() => {
    if (mode !== "info" || zoomed) return;
    const step = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" && index > 0) onStep(order[index - 1]);
      if (e.key === "ArrowRight" && index + 1 < order.length) onStep(order[index + 1]);
    };
    window.addEventListener("keydown", step);
    return () => window.removeEventListener("keydown", step);
  }, [onStep, order, index, mode, zoomed]);

  async function confirmAction() {
    setBusy(true); setError("");
    try {
      if (mode === "delete") {
        await getJSON(`/api/assets/${asset.id}`, { method: "DELETE" });
        onDelete(asset.id);
      } else if (mode === "edit") {
        const { name, subject, description, credit, kind } = changes;
        onUpdate(await patchArtwork(asset.id, { name, subject, description, credit, kind }));
        setSaved("Details saved"); setMode("info");
      } else if (mode === "logo") {
        await getJSON("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ brand: { logoAssetId: asset.id } }) });
        setSaved("Studio logo updated"); setMode("info");
        window.dispatchEvent(new CustomEvent("studio-logo", { detail: asset.id }));
      }
    } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  }

  function edit() { setChanges(asset); setMode("edit"); setSaved(""); setError(""); }
  function back() { setMode("info"); setError(""); }

  return <ArtDialog className="art-detail" label={`${asset.name} · Artwork details`} onClose={onClose} locked={busy}>
    {mode === "place" ? <Placement asset={asset} assets={assets} onBack={back} locked={busy} setLocked={setBusy} /> :
      <div className="art-split">
        <div className="art-original">
          <div className={`art-original-stage ${zoomed ? "zoomed" : ""}`}>
            <img src={originalUrl(asset)} alt={asset.description || asset.name} width={asset.width} height={asset.height} onClick={() => setZoomed(!zoomed)} />
          </div>
          <div className="art-original-bar">
            <button className="art-icon" aria-label="Previous artwork" disabled={mode !== "info" || index <= 0} onClick={() => onStep(order[index - 1])}><ChevronLeft /></button>
            <span>{String(index + 1).padStart(2, "0")} / {String(order.length).padStart(2, "0")}</span>
            <button className="art-icon" aria-label="Next artwork" disabled={mode !== "info" || index >= order.length - 1} onClick={() => onStep(order[index + 1])}><ChevronRight /></button>
            <button className="art-link" onClick={() => setZoomed(!zoomed)}>{zoomed ? <><ZoomOut size={16} /> Fit image</> : <><ZoomIn size={16} /> Actual size</>}</button>
          </div>
        </div>
        <div className="art-side">
          {mode === "info" ? <>
            <div className="art-kicker">{origin}</div>
            <h2 className="display">{asset.name}</h2>
            {asset.description && <p className="art-copy">{asset.description}</p>}
            <dl className="art-data">
              <div><dt>Type</dt><dd>{kindLabel(asset.kind)}</dd></div>
              {asset.subject && <div><dt>Subject</dt><dd>{asset.subject}</dd></div>}
              <div><dt>Dimensions</dt><dd>{dimensions(asset)} px</dd></div>
              <div><dt>File</dt><dd>{asset.mimeType.split("/")[1].toUpperCase()} · {fileSize(asset.sizeBytes)}</dd></div>
              {asset.credit && <div><dt>Credit</dt><dd>{asset.credit}</dd></div>}
            </dl>
            {asset.width < 1080 && asset.kind === "illustration" && <p className="art-hint">Best for a smaller inset or a detail alongside text.</p>}
            <div className="art-detail-actions">
              {asset.kind === "logo" ? <button type="button" className="art-button ink" onClick={() => setMode("logo")}>Set as studio logo</button> :
                <button type="button" className="art-button red" onClick={() => setMode("place")}>Use in publication <ArrowRight /></button>}
              {canPrint && <button type="button" className="art-button" onClick={onInk}><PenTool /> Photo to ink</button>}
              <div className="art-detail-utility">
                <a href={artworkDownload(asset)} className="art-button ink" download={downloadName(asset)} onClick={() => setRequested(true)}><Download /> Download</a>
                <SaveButton asset={asset} withLabel onSave={onSave} />
              </div>
              <ImageActions name={downloadName(asset)} url={originalUrl(asset)} mimeType={asset.mimeType} />
              <p role="status" className="art-hint">{requested ? "Check Downloads. If the preview blocked it, right-click or press and hold the original image to save it." : "You can also right-click or press and hold the full-size image to save it."}</p>
            </div>
            {saved && <p role="status" className="art-feedback"><Check size={15} /> {saved}</p>}
            {!asset.studioKey && <div className="art-actions art-maintenance">
              <button type="button" onClick={edit} className="art-link"><Pencil size={15}/> Edit details</button>
              <button type="button" onClick={() => { setMode("delete"); setError(""); }} className="art-link danger"><Trash2 size={15}/> Remove</button>
            </div>}
          </> : <>
            <button type="button" disabled={busy} className="art-link" onClick={back}><ArrowLeft size={14} /> Artwork details</button>
            {mode === "edit" ? <>
              <h2 className="display">Edit details</h2>
              <ArtworkFormFields fields={changes} onChange={(patch) => setChanges({ ...changes, ...patch })} fixedKind={asset.source === "ink"} />
            </> : mode === "delete" ? <>
              <h2 className="display">Remove artwork?</h2>
              <p className="art-copy">“{asset.name}” will be removed from the studio library. This cannot be undone.</p>
            </> : <>
              <h2 className="display">Change studio logo?</h2>
              <p className="art-copy">This changes the mark on all publication previews and future exports. Use only the original MerQato artwork with its clear space intact.</p>
            </>}
            {error && <p className="art-error" role="alert">{error}</p>}
            <div className="art-actions">
              <button type="button" className="art-link" disabled={busy} onClick={back}>Cancel</button>
              <button type="button" className="art-button red" disabled={busy || (mode === "edit" && !changes.name.trim())} onClick={confirmAction}>{busy ? "Working…" : mode === "edit" ? "Save details" : mode === "delete" ? "Remove artwork" : "Set logo"}</button>
            </div>
          </>}
        </div>
      </div>}
  </ArtDialog>;
}
