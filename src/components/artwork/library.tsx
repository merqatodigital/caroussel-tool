"use client";

import { useEffect, useState } from "react";
import { Check, PenTool, Upload, X } from "lucide-react";
import type { AssetView } from "@/lib/types";
import { messageOf, patchArtwork, type ImportResult } from "@/lib/artwork-client";
import { Catalogue } from "./catalogue";
import { UploadArtwork } from "./upload";
import { ArtworkDetail } from "./detail";
import { InkPress } from "./press";
import { RestoreArtwork } from "./restore";
import { LibraryDownload } from "./offline-set";

type Modal =
  | { name: "detail"; id: number; order: number[] }
  | { name: "upload"; initialFiles?: File[] }
  | { name: "restore"; initial?: File }
  | { name: "ink"; asset?: AssetView };

export function ArtworkLibrary({ initial, first, ink }: { initial: AssetView[]; first?: number; ink?: boolean }) {
  const [assets, setAssets] = useState(initial);
  const [modal, setModal] = useState<Modal | null>(ink ? { name: "ink" } : first && initial.some((a) => a.id === first) ? { name: "detail", id: first, order: initial.map((a) => a.id) } : null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [reset, setReset] = useState(0);
  const focus = modal?.name === "detail" ? assets.find((a) => a.id === modal.id) : null;

  useEffect(() => {
    if (!(message || error)) return;
    const timer = window.setTimeout(() => { setMessage(""); setError(""); }, 4300);
    return () => window.clearTimeout(timer);
  }, [message, error]);

  useEffect(() => {
    function over(e: DragEvent) {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      if (!modal) setDragging(true);
    }
    function leave(e: DragEvent) { if (!e.relatedTarget) setDragging(false); }
    function drop(e: DragEvent) {
      if (!e.dataTransfer?.files.length) return;
      e.preventDefault(); setDragging(false);
      if (!modal) {
        const files = Array.from(e.dataTransfer.files);
        if (files.length === 1 && /\.zip$/i.test(files[0].name)) setModal({ name: "restore", initial: files[0] });
        else setModal({ name: "upload", initialFiles: files });
      }
    }
    function paste(e: ClipboardEvent) {
      if (modal || !e.clipboardData?.files.length) return;
      e.preventDefault(); setModal({ name: "upload", initialFiles: Array.from(e.clipboardData.files) });
    }
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      window.removeEventListener("paste", paste);
    };
  }, [modal]);

  function close() {
    setModal(null);
    if (first || ink) window.history.replaceState(null, "", window.location.pathname);
  }
  function update(next: AssetView) {
    setAssets((all) => all.map((a) => a.id === next.id ? next : a));
  }
  async function bookmark(item: AssetView) {
    try { update(await patchArtwork(item.id, { saved: !item.saved })); }
    catch (e) { setError(messageOf(e)); }
  }
  function imported(results: ImportResult[], complete: boolean) {
    const newImages = results.filter((r) => !r.duplicate).length;
    const skipped = results.length - newImages;
    setAssets((list) => {
      const all = new Map(list.map((a) => [a.id, a]));
      for (const { asset } of results) all.set(asset.id, asset);
      const latest = [...new Set(results.filter((r) => !r.duplicate).map(({ asset }) => asset.id))].reverse();
      return [...latest.map((id) => all.get(id)!), ...Array.from(all.values()).filter((a) => !latest.includes(a.id))];
    });
    setReset((n) => n + 1);
    if (!complete) return;
    close();
    const added = newImages > 0 ? `${newImages} ${newImages === 1 ? "image" : "images"} added to the library.` : "";
    if (modal?.name === "restore") {
      setMessage(`Library restored. ${newImages} added, ${skipped} already present. Bookmarks merged.`);
    } else {
      setMessage(results.length === 1 && skipped ? `“${results[0].asset.name}” is already in your library.` :
        [added, skipped ? `${skipped} already in the library.` : ""].filter(Boolean).join(" "));
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  return (
    <section className="art-page">
      <div className="art-wrap">
        <div className="art-heading">
          <div>
            <h1 className="display">Artwork Library<span>.</span></h1>
            <p>Browse studio illustrations, upload originals or turn a photo into ink.</p>
          </div>
          <div className="art-heading-actions">
            <button type="button" className="art-button" onClick={() => setModal({ name: "ink" })}><PenTool /> Photo to ink</button>
            <LibraryDownload items={assets} all compact />
            <button type="button" className="art-button red" aria-label="Upload artwork" onClick={() => setModal({ name: "upload" })}><Upload /><span>Upload<span className="art-long-label"> artwork</span></span></button>
          </div>
        </div>
        <Catalogue key={reset} assets={assets} onSelect={(asset, order) => setModal({ name: "detail", id: asset.id, order })} onSave={bookmark} />
      </div>
      {dragging && <div className="art-dragging"><Upload size={38} /><span className="display">Drop images to add artwork</span></div>}
      {modal?.name === "upload" && <UploadArtwork initialFiles={modal.initialFiles} onClose={close} onImported={imported}
        onRestore={(file) => setModal({ name: "restore", initial: file })} />}
      {modal?.name === "restore" && <RestoreArtwork initial={modal.initial} onClose={close} onImported={imported} />}
      {modal?.name === "ink" && <InkPress assets={assets} asset={modal.asset} onClose={close} onSave={(result) => imported([result], true)} />}
      {modal?.name === "detail" && focus && <ArtworkDetail key={focus.id} asset={focus} assets={assets} order={modal.order} onStep={(id) => setModal({ ...modal, id })}
        onUpdate={update} onInk={() => setModal({ name: "ink", asset: focus })} onClose={close} onSave={bookmark}
        onDelete={(id) => { setAssets((list) => list.filter((a) => a.id !== id)); close(); setMessage("Artwork removed."); }} />}
      {(message || error) && !modal && <div className="art-toast" role="status">
        {!error && <Check size={17} />} {error || message}
        <button className="art-icon" type="button" aria-label="Dismiss notification" onClick={() => { setError(""); setMessage(""); }}><X /></button>
      </div>}
    </section>
  );
}
