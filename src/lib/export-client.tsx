"use client";

import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { getFontEmbedCSS, toBlob } from "html-to-image";
import JSZip from "jszip";
import { jsPDF } from "jspdf";
import type { FormatKey, PublicationView } from "@/lib/types";
import { FORMATS, BRAND } from "@/lib/brand";
import { PublicationPage } from "@/components/publication/render";
import { buildCtx, slugify } from "@/lib/render-ctx";

type StageProps = { pub: PublicationView; format: FormatKey; logoUrl: string | null; assetKinds: Record<number, string>; only?: number };

// Preserve page indices in the full issue even for an individual PNG.
function ExportStage({ pub, format, logoUrl, assetKinds, only }: StageProps) {
  const f = FORMATS[format];
  return <div>
    {pub.pages.map((page, i) => (only === undefined || i === only) && (
      <div key={page.id} data-export-page={i} style={{ width: f.width, height: f.height, position: "relative" }}>
        <PublicationPage page={page} ctx={buildCtx(pub, i, { format, logoUrl, assetKinds })} />
      </div>
    ))}
  </div>;
}

const FONT_LOADS = [
  '700 100px "MQ Condensed"', '400 20px "MQ Sans"', '600 20px "MQ Sans"',
  '700 20px "MQ Sans"', 'italic 400 20px "MQ Serif"', '400 20px "MQ Serif"',
];

async function waitForAssets(host: HTMLElement) {
  await Promise.all(FONT_LOADS.map((font) => document.fonts.load(font)));
  await document.fonts.ready;
  // decode() also rejects an image that already failed before the export stage
  // could subscribe to onerror. A missing file must not leave a spinner hanging.
  await Promise.all(Array.from(host.querySelectorAll("img"), async (img) => {
    try { await img.decode(); } catch {
      throw new Error(`An image could not be loaded: ${img.alt || "page artwork"}. Check it in the editor.`);
    }
  }));
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

export type RenderedPage = { index: number; blob: Blob; width: number; height: number };

export async function renderPublicationPages(opts: StageProps & {
  pixelRatio: number;
  onProgress?: (done: number, total: number) => void;
}): Promise<RenderedPage[]> {
  const { format, pixelRatio, onProgress } = opts;
  const f = FORMATS[format];
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `position:fixed;left:-30000px;top:0;width:${f.width}px;pointer-events:none;`;
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(<ExportStage {...opts} />));
    await waitForAssets(host);
    const nodes = Array.from(host.querySelectorAll<HTMLElement>("[data-export-page]"));
    if (!nodes.length) throw new Error("No pages were available to export.");
    const fontEmbedCSS = await getFontEmbedCSS(host);
    const out: RenderedPage[] = [];
    for (const [i, node] of nodes.entries()) {
      const blob = await toBlob(node, {
        pixelRatio, fontEmbedCSS, width: f.width, height: f.height, backgroundColor: BRAND.paper,
      });
      if (!blob?.size) throw new Error("The browser could not render this page. Try exporting one PNG at a time.");
      out.push({ index: Number(node.dataset.exportPage), blob, width: f.width * pixelRatio, height: f.height * pixelRatio });
      onProgress?.(i + 1, nodes.length);
    }
    return out;
  } finally {
    root.unmount();
    host.remove();
  }
}

export function pageFileName(pub: PublicationView, format: FormatKey, index: number, scale = 1) {
  return `merqato-${slugify(pub.title)}-${format}-${String(index + 1).padStart(2, "0")}${scale === 1 ? "" : `@${scale}x`}.png`;
}

export function captionsText(pub: PublicationView) {
  const m = pub.meta;
  return [
    "MERQATO EDITORIAL STUDIO — CAPTIONS", `Publication: ${pub.title}`, `Series: ${pub.series}`, "",
    "— INSTAGRAM CAPTION —", m.socialCaption, "", `Hashtags: ${m.hashtags}`, "",
    "— FACEBOOK CAPTION —", m.socialCaption, "", `Website: ${m.websiteLink || "https://merqato.digital"}`, "",
    "— TIKTOK CAPTION —", m.socialCaption, "", m.hashtags, "", "— PAGE ORDER —",
    ...pub.pages.map((p, i) => `${String(i + 1).padStart(2, "0")}  ${p.role}  (${p.templateId})  ${p.content.headline.replace(/\n/g, " ")}`),
  ].join("\n");
}

export async function buildZip(pub: PublicationView, pages: RenderedPage[], format: FormatKey) {
  const zip = new JSZip();
  const { width, height } = pages[0];
  const scale = width / FORMATS[format].width;
  for (const page of pages) {
    zip.file(`pages/${pageFileName(pub, format, page.index, scale)}`, page.blob);
  }
  zip.file("captions.txt", captionsText(pub));
  zip.file("README.txt", `MerQato Editorial Studio export\nPublication: ${pub.title}\nFormat: ${FORMATS[format].label} (${width} x ${height} px, ${pages.length} pages)\nExtract the ZIP and select the numbered PNGs in /pages in order.\n`);
  return zip.generateAsync({ type: "blob", compression: "STORE" });
}

export async function buildPdf(pages: RenderedPage[], format: FormatKey): Promise<Blob> {
  const f = FORMATS[format];
  const doc = new jsPDF({ orientation: "portrait", unit: "px", format: [f.width, f.height], compress: true });
  for (const [i, page] of pages.entries()) {
    if (i > 0) doc.addPage([f.width, f.height], "portrait");
    doc.addImage(new Uint8Array(await page.blob.arrayBuffer()), "PNG", 0, 0, f.width, f.height, undefined, "FAST");
  }
  return doc.output("blob");
}
