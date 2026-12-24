/* eslint-disable @next/next/no-img-element */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArchiveRestore, LoaderCircle, Plus, Upload, X } from "lucide-react";
import { IMAGE_TYPES } from "@/lib/artwork";
import { addArtwork, fileSize, fileTitle, messageOf, validateFile, type ArtworkFields, type ImportResult } from "@/lib/artwork-client";
import { ArtDialog, ArtworkFormFields } from "./ui";

function LocalImage({ file }: { file: File }) {
  const preview = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const local = URL.createObjectURL(file);
    if (preview.current) preview.current.src = local;
    return () => URL.revokeObjectURL(local);
  }, [file]);
  return <img ref={preview} alt="" />;
}

export function UploadArtwork({ onClose, onImported, onRestore, initialFiles = [] }: {
  onRestore: (file?: File) => void;
  onClose: () => void; onImported: (result: ImportResult[], complete: boolean) => void; initialFiles?: File[];
}) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>(() => initialFiles.filter((file) => !validateFile(file)));
  const [override, setOverride] = useState<{ file: File; title: string }>();
  const [meta, setMeta] = useState<ArtworkFields>({ name: "", credit: "", description: "", kind: "illustration", subject: "" });
  const [error, setError] = useState(() => initialFiles.map(validateFile).find(Boolean) ?? "");
  const [over, setOver] = useState(false);
  const [sending, setSending] = useState(0);
  const name = files.length === 1 ? (override?.file === files[0] ? override.title : fileTitle(files[0]) || "Untitled") : "";
  const busy = sending > 0;

  const receive = useCallback((items: File[]) => {
    if (!items.length) return;
    if (items.length === 1 && /\.zip$/i.test(items[0].name)) {
      if (files.length) setError("Add the selected images first, then restore the ZIP separately.");
      else onRestore(items[0]);
      return;
    }
    const valid: File[] = [];
    let issue = "";
    for (const file of items) {
      const problem = validateFile(file);
      if (problem) { issue = `${file.name}: ${problem}`; continue; }
      valid.push(file);
    }
    setError(issue);
    setFiles((prev) => [...new Set([...prev, ...valid])]);
  }, [files.length, onRestore]);

  useEffect(() => {
    if (busy) return;
    const paste = (e: ClipboardEvent) => {
      if (e.clipboardData?.files.length) { e.preventDefault(); receive(Array.from(e.clipboardData.files)); }
    };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [busy, receive]);
  async function send() {
    if (!files.length || busy) return;
    setError("");
    const done: ImportResult[] = [];
    try {
      for (const file of files) {
        setSending(done.length + 1);
        done.push(await addArtwork(file, { ...meta, name: files.length === 1 ? name : fileTitle(file) }));
      }
      onImported(done, true);
    } catch (e) {
      if (done.length) { onImported(done, false); setFiles(files.slice(done.length)); }
      setError(`${files[done.length]?.name ?? "File"}: ${messageOf(e)}`);
    } finally { setSending(0); }
  }

  return (
    <ArtDialog label="Upload artwork" className="art-upload" onClose={onClose} locked={busy}>
      <div className="art-dialog-head"><h2 className="display">Upload artwork</h2></div>
      <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <fieldset className="art-upload-body" disabled={busy}>
          <input ref={input} aria-label="Choose images to upload" multiple type="file" accept={`${IMAGE_TYPES},.zip,application/zip`} hidden
            onChange={(e) => { receive(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
          <div className={`art-drop ${over ? "is-over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); if (!busy) receive(Array.from(e.dataTransfer.files)); }}>
            {files.length > 0 && <div className="art-file-strip">
              {files.map((file, i) => <div className="art-file" key={`${file.name}-${file.lastModified}-${i}`}>
                <LocalImage file={file} />
                <div><strong>{file.name}</strong><small>{fileSize(file.size)}</small></div>
                <button type="button" aria-label={`Remove ${file.name}`} className="art-icon" onClick={() => setFiles(files.filter((_, j) => j !== i))}><X /></button>
              </div>)}
            </div>}
            <button className="art-drop-button" type="button" onClick={() => input.current?.click()}>
              {files.length ? <><Plus size={16} /> Add more images</> : <><Upload size={27} /><b>Choose images</b><span>or drag and drop or paste here</span><small>PNG, JPEG, WebP or GIF · 12 MB per image</small></>}
            </button>
          </div>
          {!files.length && <div className="art-actions restore-invitation">
            <span>Have a MerQato backup?</span>
            <button type="button" className="art-link" onClick={() => onRestore()}><ArchiveRestore size={16}/> Restore ZIP</button>
          </div>}
          {files.length > 1 && <p className="art-hint">Filenames become titles. The details below apply to all {files.length} images.</p>}
          <ArtworkFormFields fields={{ ...meta, name }} batch={files.length !== 1} onChange={(patch) => {
            if (patch.name !== undefined) setOverride({ file: files[0], title: patch.name });
            else setMeta({ ...meta, ...patch });
          }} />
          {meta.kind === "logo" && <p className="art-hint">Upload the original mark with its clear space intact. Logos are kept out of illustration treatments.</p>}
          {error && <p className="art-error" role="alert">{error}</p>}
        </fieldset>
        <div className="art-dialog-foot art-actions">
          <button type="button" className="art-link" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="submit" className="art-button red" disabled={!files.length || busy || (files.length === 1 && !name.trim())}>
            {busy ? <><LoaderCircle className="animate-spin" /> Adding {sending} of {files.length}…</> : <><Plus />Add {files.length > 1 ? `${files.length} images ` : ""}to library</>}
          </button>
        </div>
      </form>
    </ArtDialog>
  );
}
