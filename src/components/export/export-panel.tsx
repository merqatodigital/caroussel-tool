"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Check, Copy, Download, FileArchive, FileText, LoaderCircle } from "lucide-react";
import type { FormatKey, PublicationView } from "@/lib/types";
import { FORMATS, templateById } from "@/lib/brand";
import { LivePage } from "@/components/publication/live-preview";
import { LibraryDownload } from "@/components/artwork/offline-set";
import { useLocalDownloads } from "@/components/local-downloads";
import { useStudio } from "@/lib/use-studio";
import { getJSON, messageOf } from "@/lib/artwork-client";
import { slugify } from "@/lib/render-ctx";
import "./proofs.css";

type Job = "zip" | "high" | "pdf" | number;
const platform = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok" };
const notes = {
  instagram: "Upload the PNGs to Instagram in number order. The caption and hashtags are in captions.txt.",
  facebook: "Select the numbered PNGs for your multi-photo post. The caption and website link are in captions.txt.",
  tiktok: "Select the numbered PNGs in TikTok Photo Mode. The caption and hashtags are in captions.txt.",
};

type Issue = { publication: PublicationView };

export function ExportPanel({ id }: { id: number }) {
  const studio = useStudio();
  const [pub, setPub] = useState<PublicationView | null>(null);
  const [format, setFormat] = useState<FormatKey>("instagram");
  const [actual, setActual] = useState(false);
  const [busy, setBusy] = useState<Job | "approval" | null>(null);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const delivery = useLocalDownloads();
  const path = `/api/publications/${id}`;

  useEffect(() => {
    const ctrl = new AbortController();
    getJSON<Issue>(path, { signal: ctrl.signal }).then(({ publication }) => {
      setPub(publication); setFormat(publication.format);
    }).catch((e) => { if (!ctrl.signal.aborted) setError(messageOf(e)); });
    return () => ctrl.abort();
  }, [path]);

  const approve = async () => {
    if (!pub || busy !== null) return;
    setBusy("approval"); setError("");
    try {
      const { publication } = await getJSON<Issue>(path, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: pub.status === "approved" ? "draft" : "approved" }),
      });
      setPub(publication);
    } catch (e) { setError(messageOf(e)); } finally { setBusy(null); }
  };

  // The active proof is the only source of the format for every file. Never
  // try to launch multiple browser downloads with one click.
  async function render(job: Job) {
    if (!pub || pub.status !== "approved" || busy !== null || !studio.loaded) return;
    setBusy(job); setProgress("Preparing…"); setError("");
    try {
      const { publication: latest } = await getJSON<Issue>(path);
      if (latest.status !== "approved" || latest.updatedAt !== pub.updatedAt) {
        setPub(latest);
        setError("The issue has changed. Review the updated pages before downloading.");
        return;
      }
      const { buildPdf, buildZip, captionsText, pageFileName, renderPublicationPages } = await import("@/lib/export-client");
      const scale = job === "high" || job === "pdf" ? 2 : 1;
      const pages = await renderPublicationPages({
        pub, format, pixelRatio: scale, only: typeof job === "number" ? job : undefined,
        logoUrl: studio.logoUrl, assetKinds: studio.assetKinds,
        onProgress: (done, total) => setProgress(`Rendering ${done} of ${total}…`),
      });
      const first = pages[0];
      const base = `merqato-${slugify(pub.title)}-${format}`;
      const files = pages.map((p) => ({ name: pageFileName(pub, format, p.index, scale), blob: p.blob }));
      let name: string;
      if (job === "pdf") {
        setProgress("Preparing PDF…");
        name = `${base}-print.pdf`;
        delivery.offer({ name, blob: await buildPdf(pages, format) });
      } else if (typeof job === "number") {
        name = files[0].name;
        delivery.offer(files[0]);
      } else {
        setProgress("Packing files…");
        name = `${base}-${first.width}x${first.height}.zip`;
        const blob = await buildZip(pub, pages, format);
        delivery.offer({ name, blob }, files, { name: `${base}-captions.txt`, blob: new Blob([captionsText(pub)], { type: "text/plain;charset=utf-8" }) });
      }
      // Log the generated package, not a claim about a browser's save location.
      void getJSON("/api/exports", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicationId: pub.id, publicationTitle: pub.title, format,
          kind: job === "pdf" ? "pdf" : typeof job === "number" ? "png" : "zip",
          fileName: name, pageCount: pages.length, width: first.width, height: first.height }),
      }).catch(() => setError("Your files are ready, but the export history couldn't be updated."));
    } catch (e) { setError(`Export failed: ${messageOf(e)}`); }
    finally { setBusy(null); setProgress(""); }
  }

  if (!pub) return <div className="art-wrap proofs-pending"><p role="status">{error || "Preparing proofs…"}</p>
    {error && <Link href="/publications" className="art-link"><ArrowLeft size={16} />Back to publications</Link>}
  </div>;
  const approved = pub.status === "approved";
  const f = FORMATS[format];
  const disabled = !approved || busy !== null || !studio.loaded;
  const artworkIds = new Set(pub.pages.flatMap((page) => templateById(page.templateId).slots.map((slot) => page.images[slot.id]?.assetId)));
  const originals = Array.from(artworkIds).flatMap((assetId) => studio.assets.find((a) => a.id === assetId) ?? []);
  const missingQuotes = pub.pages.flatMap((p, index) =>
    p.templateId === "pull-quote" && !p.content.pullQuote?.trim() ? [String(index + 1).padStart(2, "0")] : []);
  const extra = format === "facebook" ? pub.meta.websiteLink : pub.meta.hashtags;
  return (
    <div className="art-page">
      <div className="art-wrap proofs">
        <div className="proofs-head">
          <div>
            <Link className="art-link" href={`/publications/${pub.id}`}><ArrowLeft size={15} /> Back to editor</Link>
            <h1 className="display">Final proofs and files<span>.</span></h1>
            <p>{pub.title}</p>
          </div>
          <div className="proofs-approval">
            <span className="eyebrow">{approved ? "Approved" : pub.status === "draft" ? "Draft" : "In review"}</span>
            <button type="button" disabled={busy !== null || !studio.loaded} className={`art-button${approved ? "" : " red"}`} onClick={approve}>
              {busy === "approval" ? "Saving…" : approved ? "Withdraw approval" : <><Check />Approve for export</>}
            </button>
          </div>
        </div>
        <div className="proofs-toolbar">
          <div className="proofs-switch" role="group" aria-label="Platform for preview and download">
            {(Object.keys(FORMATS) as FormatKey[]).map((key) => (
              <button type="button" key={key} aria-pressed={format === key} disabled={busy !== null} onClick={() => setFormat(key)}>
                {platform[key]} <span>{FORMATS[key].ratio}</span>
              </button>
            ))}
          </div>
          <div><span>{f.width} × {f.height} px</span>
            <label><input type="checkbox" checked={actual} onChange={(e) => setActual(e.target.checked)} />Actual size</label>
          </div>
        </div>
        {(error || studio.error) && <p className="art-error" role="alert">{error || studio.error}</p>}
        <div className="proofs-body">
          <section className="proofs-stage" aria-label="Publication proofs">
            <div className={actual ? "proofs-display actual" : "proofs-display"}>
              {pub.pages.map((p, i) => (
                <div key={p.id} className="proofs-page" style={actual ? { width: f.width } : undefined}>
                  <LivePage pub={pub} index={i} format={format} logoUrl={studio.logoUrl} assetKinds={studio.assetKinds}
                    maxWidth={actual ? f.width : 410} maxHeight={actual ? f.height : 595} />
                  <div className="proofs-page-actions" style={{ maxWidth: actual ? f.width : Math.min(410, f.width * 595 / f.height) }}>
                    <span>{String(i + 1).padStart(2, "0")} · {p.role}</span>
                    <button type="button" disabled={disabled} className="art-link" aria-label={`Download page ${i + 1} as PNG`}
                      title={approved ? `Download ${f.width} × ${f.height} PNG` : "Approve for export first"} onClick={() => render(i)}>
                      {busy === i ? <LoaderCircle className="animate-spin" size={15} /> : <Download size={15} />} PNG
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
          <aside className="proofs-files">
            <section>
              <h2 className="display">{f.label}</h2>
              <div className="proofs-stats">{pub.pages.length} PNGs · {f.width} × {f.height} px · {f.ratio}</div>
              <p className="art-copy">{!approved ? <><b>Approval needed.</b> Check all pages, then choose “Approve for export” to unlock the finished files.</> : notes[format]}</p>
              {missingQuotes.length > 0 && <p className="art-hint proof-notice">
                <strong>Page {missingQuotes.join(", ")}:</strong> the pull quote is empty. <Link href={`/publications/${pub.id}`}>Add the quote in Words</Link> or change the layout before sharing.
              </p>}
              <button type="button" disabled={disabled} className="art-button red" onClick={() => render("zip")}><FileArchive />{busy === "zip" ? progress : "Download ZIP"}</button>
              <p className="art-hint">One file with numbered PNGs and captions. To save a single image, use PNG below its preview.</p>
              <div className="proofs-alt">
                <button type="button" disabled={disabled} onClick={() => render("high")}><Download size={16} />{busy === "high" ? progress : "Full-resolution ZIP"}</button>
                <button type="button" disabled={disabled} onClick={() => render("pdf")}><FileText size={16} />{busy === "pdf" ? progress : "Download PDF"}</button>
              </div>
              <p className="art-hint">High-resolution files use {f.width * 2} × {f.height * 2} px pages.</p>
            </section>
            <section className="proofs-originals">
              <h2 className="display">Original artwork</h2>
              <p className="art-copy">Save the images visible in this layout without text or crops. No approval required.</p>
              {originals.length > 0 && <LibraryDownload items={originals} text={`Download ${originals.length} original${originals.length === 1 ? "" : "s"} (ZIP)`} />}
              <Link className="art-link" href="/artwork">Open Artwork Library <ArrowUpRight size={15} /></Link>
            </section>
            <CaptionBlock key={format} title={`${platform[format]} caption`} text={pub.meta.socialCaption} extra={extra} />
          </aside>
        </div>
        {delivery.dialog}
      </div>
    </div>
  );
}

function CaptionBlock({ title, text, extra }: { title: string; text: string; extra: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const full = `${text}\n\n${extra}`;
  async function copy() {
    try { await navigator.clipboard.writeText(full); setState("copied"); }
    catch { setState("manual"); }
  }
  return <section className="proofs-copy">
    <div className="art-actions">
      <h3>{title}</h3>
      <button type="button" className="art-link" onClick={copy}><Copy size={14} />{state === "copied" ? "Copied" : "Copy"}</button>
    </div>
    {state === "manual" ? <textarea className="art-field" aria-label={title} readOnly value={full} rows={9} onFocus={(e) => e.target.select()} /> :
      <><p className="art-copy">{text}</p><p className="art-hint">{extra}</p></>}
  </section>;
}
