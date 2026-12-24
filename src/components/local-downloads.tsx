/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Download, FileArchive, FileText } from "lucide-react";
import { ArtDialog } from "@/components/artwork/ui";
import { ImageActions } from "@/components/image-actions";
import { fileSize } from "@/lib/artwork-client";

export type OutputFile = { blob: Blob; name: string };
type LocalFile = OutputFile & { url: string };
type Delivery = { primary: LocalFile; pages: LocalFile[]; caption?: LocalFile };

function localFile(file: OutputFile): LocalFile {
  return { ...file, url: URL.createObjectURL(file.blob) };
}

// Rendered proofs and publication pages never need to leave the browser. Try
// ONE download, then keep real file links and the full images available even
// if the original user gesture expired or an embedded host blocks downloads.
export function useLocalDownloads() {
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  useEffect(() => {
    if (!delivery) return;
    return () => {
      const files = [delivery.primary, ...delivery.pages, delivery.caption];
      for (const file of files) if (file) URL.revokeObjectURL(file.url);
    };
  }, [delivery]);

  function offer(primary: OutputFile, pages: OutputFile[] = [], caption?: OutputFile) {
    const file = localFile(primary);
    setDelivery({ primary: file, pages: pages.map(localFile), caption: caption && localFile(caption) });
    const anchor = document.createElement("a");
    anchor.href = file.url;
    anchor.download = file.name;
    document.body.appendChild(anchor);
    try { anchor.click(); } finally { anchor.remove(); }
  }

  return { offer, dialog: delivery ? <LocalFiles data={delivery} close={() => setDelivery(null)} /> : null };
}

function LocalFiles({ data, close }: { data: Delivery; close: () => void }) {
  const { primary, caption, pages } = data;
  const isPicture = primary.blob.type.startsWith("image/");
  const pdf = primary.blob.type === "application/pdf";
  const pictures = isPicture ? [primary] : pages;
  const kind = isPicture ? "PNG" : pdf ? "PDF" : "ZIP";
  return <ArtDialog label="Export files" className={`local-files ${pages.length > 1 ? "local-carousel" : ""}`} onClose={close}>
    <div className="art-dialog-head"><h2 className="display">{isPicture ? "Your image is ready" : "Your files are ready"}</h2></div>
    <div className="art-delivery-content">
      <div className="archive-file-line">
        {pdf ? <FileText /> : !isPicture && <FileArchive />}
        <div><strong>{primary.name}</strong><p className="art-hint">{fileSize(primary.blob.size)}{pages.length ? ` · ${pages.length} images and captions` : ""}</p></div>
        <a className="art-button ink" download={primary.name} href={primary.url}><Download />Save {kind}</a>
      </div>
      <p className="art-hint">Check your browser’s Downloads. {pictures.length
        ? "If nothing saved, use the links here, or right-click or press and hold an image to save the full PNG."
        : "If nothing saved, open the PDF in its own tab or retry from a standalone studio window."}</p>
      {pdf && <a className="art-link" href={primary.url} target="_blank" rel="noopener noreferrer"><ArrowUpRight size={16} /> Open PDF</a>}
      {pictures.length > 0 && <div className="local-prints">
        {pictures.map((p, i) => <figure key={p.url}>
          <img src={p.url} alt={p.name} />
          <figcaption>
            {!isPicture && <a className="art-button" href={p.url} download={p.name}><Download /> Save page {String(i + 1).padStart(2, "0")}</a>}
            <ImageActions label="Open PNG" name={p.name} url={p.url} blob={p.blob} mimeType="image/png" />
          </figcaption>
        </figure>)}
      </div>}
      {caption && <div className="delivery-note art-actions">
        <a className="art-link" href={caption.url} download={caption.name}><Download size={15}/> Save captions.txt</a>
        <a className="art-link" href={caption.url} target="_blank" rel="noopener noreferrer"><ArrowUpRight size={15}/> Open text</a>
      </div>}
    </div>
  </ArtDialog>;
}
