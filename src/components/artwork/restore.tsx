"use client";

import { useEffect, useRef, useState } from "react";
import { ArchiveRestore, FileArchive, LoaderCircle } from "lucide-react";
import { getJSON, fileSize, messageOf, type ImportResult } from "@/lib/artwork-client";
import { inspectBackup, restoreOne, type RestoreItem } from "@/lib/restore-artwork";
import type { AssetView } from "@/lib/types";
import { ArtDialog } from "./ui";

export function RestoreArtwork({ onClose, initial, onImported }: {
  onClose: () => void; initial?: File;
  onImported: (results: ImportResult[], complete: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | undefined>(initial);
  const [bundle, setBundle] = useState<{ file: File; entries: RestoreItem[]; error?: string }>();
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const part = bundle?.file === file ? bundle : undefined;
  const items = part?.entries ?? [];
  const custom = items.filter(({ item }) => item.source !== "studio").length;
  const busy = progress > 0;

  useEffect(() => {
    if (!file) return;
    let active = true;
    inspectBackup(file).then((entries) => {
      if (active) setBundle({ file, entries });
    }).catch((e) => { if (active) setBundle({ file, entries: [], error: messageOf(e) }); });
    return () => { active = false; };
  }, [file]);

  async function restore() {
    if (!items.length || busy) return;
    const results: ImportResult[] = [];
    setError(""); setProgress(1);
    try {
      const { assets } = await getJSON<{ assets: AssetView[] }>("/api/assets");
      for (const row of items) {
        setProgress(results.length + 1);
        results.push(await restoreOne(row, assets));
      }
      onImported(results, true);
    } catch (e) {
      if (results.length) onImported(results, false);
      setError(`${results.length} of ${items.length} checked. ${messageOf(e)} You can retry without duplicating images.`);
    } finally { setProgress(0); }
  }

  return <ArtDialog label="Restore artwork" className="art-upload" onClose={onClose} locked={busy}>
    <div className="art-dialog-head"><h2 className="display">Restore artwork</h2></div>
    <div className="art-upload-body">
      <p className="art-copy">Choose a ZIP downloaded from the Artwork Library. No need to unzip it first.</p>
      <input ref={input} type="file" hidden accept=".zip,application/zip" aria-label="Artwork backup ZIP" disabled={busy}
        onChange={(e) => { const next = e.target.files?.[0]; if (next) { setFile(next); setError(""); } e.target.value = ""; }} />
      <div className="art-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => {
        e.preventDefault(); e.stopPropagation();
        if (!busy && e.dataTransfer.files[0]) { setFile(e.dataTransfer.files[0]); setError(""); }
      }}>
        <button type="button" className="art-drop-button" disabled={busy} onClick={() => input.current?.click()}>
          <FileArchive size={28} /><b>{file ? file.name : "Choose a ZIP"}</b>
          {file ? <small>{fileSize(file.size)} · Choose another file</small> : <span>or drop it here</span>}
        </button>
      </div>
      {file && !part && <p role="status" className="art-hint">Checking the file list…</p>}
      {!!items.length && <div className="restore-summary"><strong>{items.length} {items.length === 1 ? "image" : "images"} in this backup</strong>
        <p className="art-hint">{custom} uploaded or ink · {items.length - custom} studio · {items.filter(({ item }) => item.saved).length} bookmarked</p></div>}
      <p className="art-hint">This adds missing originals with their titles, credits and bookmarks. Existing images and edits stay intact. It won’t change publications, settings or the active logo.</p>
      {(error || part?.error) && <p role="alert" className="art-error">{error || part?.error}</p>}
    </div>
    <div className="art-dialog-foot art-actions">
      <button type="button" className="art-link" onClick={onClose} disabled={busy}>Cancel</button>
      <button type="button" className="art-button red" disabled={!items.length || busy} onClick={restore}>
        {busy ? <><LoaderCircle className="animate-spin"/> Restoring {progress} of {items.length}…</> : <><ArchiveRestore /> Restore images</>}
      </button>
    </div>
  </ArtDialog>;
}
