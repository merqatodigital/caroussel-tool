import type { FormatKey, PublicationView } from "@/lib/types";
import { FORMATS, seriesBySlug } from "@/lib/brand";
import type { RenderCtx } from "@/components/publication/render";

export type CtxOptions = {
  format: FormatKey;
  logoUrl: string | null;
  assetKinds: Record<number, string>;
};

// One place that turns publication data into the exact render context.
// The live preview, the spread view and the export stage all use this.
export function buildCtx(pub: PublicationView, pageIndex: number, opts: CtxOptions): RenderCtx {
  const f = FORMATS[opts.format];
  const series = seriesBySlug(pub.series);
  return {
    seriesKicker: series.name,
    issueLabel: `Issue ${String(pub.issueNumber).padStart(2, "0")} — ${pub.issueDate}`,
    pageNumber: pageIndex + 1,
    total: pub.pages.length,
    websiteText: "merqato.digital",
    logoUrl: opts.logoUrl,
    width: f.width,
    height: f.height,
    safeBottom: f.safeBottom,
    assetKinds: opts.assetKinds,
  };
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "publication";
}
