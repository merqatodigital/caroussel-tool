/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Download, FileArchive, Images, X } from "lucide-react";
import { originalUrl } from "@/lib/artwork";
import { fileSize } from "@/lib/artwork-client";
import { LIBRARY_ZIP, selectionUrl, zipName } from "@/lib/artwork-transfer";
import type { AssetView } from "@/lib/types";
import { ArtDialog } from "./ui";

type Props = { items: AssetView[]; all?: boolean; saved?: boolean; compact?: boolean; text?: string };

// The actual link is present before the click: no delayed synthetic download,
// temporary blob or permission to initiate multiple downloads is required.
export function LibraryDownload({ items, all = false, saved = false, compact = false, text }: Props) {
  const [notice, setNotice] = useState<"hint" | "help" | "originals" | null>(null);
  const url = all ? LIBRARY_ZIP : selectionUrl(items, saved);
  const filename = zipName(items.length, saved);
  const total = fileSize(items.reduce((bytes, a) => bytes + a.sizeBytes, 0));
  const label = text ?? (compact ? "Download ZIP" : saved ? "Download saved artwork (ZIP)" : "Download artwork (ZIP)");
  useEffect(() => {
    if (notice !== "hint") return;
    const timeout = window.setTimeout(() => setNotice(null), 14000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  if (!items.length) return null;
  return <>
    <a className={`art-button library-download${compact ? " ink" : ""}`} href={url} download={filename}
      title={`Download ${all ? "all " : ""}${items.length} originals with credits · ${total}`} aria-label={label}
      onClick={(e) => {
        if (!e.ctrlKey && !e.metaKey && !e.shiftKey) setNotice(window.self !== window.top ? "help" : "hint");
      }}>
      <Download aria-hidden="true"/><span>{label}</span>
    </a>
    {notice === "hint" && <div className="art-toast library-file-hint" role="status">
      <FileArchive size={18}/><span>ZIP requested · {total}</span>
      <button type="button" className="art-link" onClick={() => setNotice("help")}>Download help</button>
      <button type="button" className="art-icon" aria-label="Dismiss download notice" onClick={() => setNotice(null)}><X /></button>
    </div>}
    {(notice === "help" || notice === "originals") && <ArtDialog label="Artwork downloads" className="art-delivery" onClose={() => setNotice(null)}>
      <div className="art-dialog-head"><h2 className="display">Artwork downloads</h2></div>
      <div className="art-delivery-content">
        <div className="archive-file-line">
          <FileArchive size={25} aria-hidden="true" />
          <div><strong>{filename}</strong><p className="art-hint">{items.length} {items.length === 1 ? "original" : "originals"} · {total} · Includes credits and a library manifest</p></div>
        </div>
        <p className="art-copy">Check your browser’s Downloads. If nothing appears, open the studio in its own tab using the preview toolbar, then try <strong>Download ZIP</strong> again.</p>
        <div className="delivery-buttons">
          <a className="art-button ink" href={url} download={filename}><Download /> Retry ZIP</a>
          <button type="button" className="art-button" aria-expanded={notice === "originals"} onClick={() => setNotice(notice === "help" ? "originals" : "help")}><Images /> {notice === "originals" ? "Hide originals" : "Show originals"}</button>
        </div>
        {notice === "originals" && <section className="delivery-originals">
          <p className="art-hint">These are the full files, not thumbnails. Right-click or press and hold an image to save it.</p>
          <div className="delivery-prints">
            {items.map((a) => <figure key={a.id}>
              <img src={originalUrl(a)} width={a.width} height={a.height} alt={a.name} loading="lazy" />
              <figcaption><a className="art-link" href={originalUrl(a)} target="_blank" rel="noopener noreferrer">{a.name} <ArrowUpRight size={14} /></a></figcaption>
            </figure>)}
          </div>
        </section>}
        <div className="delivery-note"><h3>Moving the studio?</h3>
          <p className="art-hint">Open <strong>ARTWORK.html</strong> in the extracted project to find the 17 original images in this release. For later additions, keep a library ZIP private and use <strong>Upload artwork → Restore ZIP</strong> on the new installation. The ZIP is not a publication or database backup.</p>
        </div>
      </div>
    </ArtDialog>}
  </>;
}

export function OfflineSet({ items, saved, all = false }: Props) {
  const total = items.reduce((size, a) => size + a.sizeBytes, 0);
  return <section className={`art-set${saved ? " saved-set" : ""}`}>
    <div>
      <strong>{items.length} original {items.length === 1 ? "file" : "files"} · {fileSize(total)}</strong>
      <p className="art-hint">Includes this view, credits and bookmarks. Import via Upload artwork → Restore ZIP.</p>
    </div>
    <LibraryDownload items={items} saved={saved} all={all} />
  </section>;
}
