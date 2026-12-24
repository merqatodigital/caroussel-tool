/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Images, Upload } from "lucide-react";
import { IMAGE_TYPES, artworkDownload, downloadName, freshSlot, originalUrl, kindLabel } from "@/lib/artwork";
import { addArtwork, fileTitle, messageOf } from "@/lib/artwork-client";
import { templateById } from "@/lib/brand";
import type { AssetView, ImageSlotState, PageView, PublicationView } from "@/lib/types";
import { ArtworkPicker } from "./catalogue";

type Props = {
  page: PageView;
  publication: PublicationView;
  assets: AssetView[];
  onChange: (images: Record<string, ImageSlotState>) => void;
  onUploaded: () => Promise<void>;
};

export function ImagesPanel({ page, publication, assets, onChange, onUploaded }: Props) {
  const [slotId, setSlotId] = useState("");
  const [uploading, setUploading] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function patch(slot: string, state: ImageSlotState) {
    const next = { ...page.images, [slot]: state };
    const used = new Set(publication.pages.flatMap((p) => {
      const slots = p.id === page.id ? next : p.images;
      return templateById(p.templateId).slots.map((s) => slots[s.id]?.assetId).filter(Boolean);
    }));
    if (used.size > 6) { setError("This issue already uses six images. Replace an image or remove one first."); return; }
    setError(""); setMessage(""); onChange(next);
  }

  function choose(slot: string, asset: AssetView) {
    if (asset.id !== page.images[slot]?.assetId) patch(slot, freshSlot(asset));
    setSlotId("");
  }

  async function upload(slot: string, file: File) {
    setUploading(slot); setError("");
    try {
      const { asset, duplicate } = await addArtwork(file, { kind: "photo", name: fileTitle(file), credit: "", description: "", subject: "" });
      await onUploaded();
      choose(slot, asset);
      if (duplicate) setMessage("This photo was already in the library, so no new copy was made.");
    } catch (e) { setError(messageOf(e)); } finally { setUploading(""); }
  }

  return <div className="art-image-panel">
    {publication.status !== "draft" && <p className="art-hint">Changing a picture or its crop will return this issue to Draft for review.</p>}
    {error && <p className="art-error" role="alert">{error}</p>}
    {message && <p className="art-hint" role="status">{message}</p>}
    {templateById(page.templateId).slots.map((slot) => {
      const state = page.images[slot.id];
      const selected = assets.find((a) => a.id === state?.assetId);
      const fit = state?.fit ?? "cover";
      const crop = state?.crop ?? { x: 50, y: 50, zoom: 1 };
      return <section key={slot.id} className="art-slot">
        <div className="art-actions"><strong>{slot.label}</strong>
          {state?.assetId != null && <button type="button" className="art-link danger" onClick={() => patch(slot.id, { assetId: null, crop: { x: 50, y: 50, zoom: 1 } })}>Remove</button>}
        </div>
        <p className="art-hint">{slot.hint}</p>
        {selected && <>
          <button type="button" aria-label={`Replace ${selected.name}`} className="art-slot-thumb" onClick={() => setSlotId(slot.id)}>
            <img src={originalUrl(selected)} alt={selected.name} style={{ objectFit: fit, objectPosition: `${crop.x}% ${crop.y}%`, transform: `scale(${crop.zoom})` }} />
          </button>
          <p className="art-hint">{selected.name} · {kindLabel(selected.kind)}</p>
          <div className="art-slot-links">
            <a className="art-link" href={artworkDownload(selected)} download={downloadName(selected)}
              onClick={() => setMessage("If downloads are blocked, right-click or press and hold the picture. This saves the uncropped original.")}>
              <Download size={15} /> Download original
            </a>
            <Link className="art-link" href={`/artwork?view=${selected.id}`}>View in library</Link>
          </div>
        </>}
        <div className="art-slot-buttons">
          <button className="art-button ink" disabled={!!uploading} onClick={() => setSlotId(slot.id)}><Images />Browse artwork</button>
          <label className="art-button" title="Upload a photograph"><Upload />{uploading === slot.id ? "Uploading…" : "Upload"}
            <input className="sr-only" aria-label="Upload photo" type="file" accept={IMAGE_TYPES} disabled={!!uploading}
              onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(slot.id, file); e.target.value = ""; }} />
          </label>
        </div>
        {selected && state && <>
          <div className="art-segment" role="group" aria-label="Image placement">
            {(["contain", "cover"] as const).map((opt) => <button type="button" key={opt} aria-pressed={fit === opt}
              onClick={() => patch(slot.id, { ...state, fit: opt, crop: { x: 50, y: 50, zoom: 1 } })}>
              {opt === "contain" ? "Fit whole image" : "Fill frame"}
            </button>)}
          </div>
          {(["x", "y", "zoom"] as const).map((axis) => <label key={axis} className="art-label">
            <span>{axis === "x" ? "Horizontal crop" : axis === "y" ? "Vertical crop" : "Zoom"}
              <output>{axis === "zoom" ? `${crop.zoom.toFixed(2)}×` : `${crop[axis]}%`}</output>
            </span>
            <input type="range" min={axis === "zoom" ? 1 : 0} max={axis === "zoom" ? 2.5 : 100} step={axis === "zoom" ? 0.01 : 1} value={crop[axis]}
              onChange={(e) => patch(slot.id, { ...state, crop: { ...crop, [axis]: Number(e.target.value) } })} />
          </label>)}
          <label className="art-label"><span>Caption</span>
            <input className="art-field" placeholder="What does the image show?" value={state.caption ?? ""}
              onChange={(e) => patch(slot.id, { ...state, caption: e.target.value })} />
          </label>
        </>}
      </section>;
    })}
    <Link href="/artwork" className="art-link">Open Artwork Library →</Link>
    {slotId && <ArtworkPicker assets={assets} chosenId={page.images[slotId]?.assetId}
      onSelect={(asset) => choose(slotId, asset)} onClose={() => setSlotId("")} />}
  </div>;
}
