import { dimensions, downloadName, kindLabel } from "@/lib/artwork";
import type { AssetView } from "@/lib/types";

export const LIBRARY_ZIP = "/api/assets/library.zip";
export const MANIFEST = "merqato-artwork.json";
export const ARCHIVE_FORMAT = "merqato-artwork";
export const ARCHIVE_VERSION = 1;

export function selectionUrl(items: AssetView[], saved: boolean) {
  return `${LIBRARY_ZIP}?ids=${items.map((a) => a.id).join(",")}${saved ? "&saved=1" : ""}`;
}

export function zipName(count: number, saved = false) {
  return `merqato-${saved ? "saved-" : ""}artwork-${count}.zip`;
}

export type LibraryItem = Omit<AssetView, "id"> & { file: string };

// Explicit metadata allowlist. Never serialise an issue, the settings table,
// connection details, API keys or identifiers local to one database.
export function libraryManifest(assets: AssetView[]) {
  const digits = Math.max(String(assets.length).length, 2);
  const items = assets.map((a, i): LibraryItem => ({
    file: `artwork/${String(i + 1).padStart(digits, "0")}-${downloadName(a)}`,
    name: a.name, kind: a.kind, source: a.source, studioKey: a.studioKey,
    width: a.width, height: a.height, mimeType: a.mimeType, sizeBytes: a.sizeBytes,
    subject: a.subject, description: a.description, credit: a.credit,
    saved: a.saved, createdAt: a.createdAt,
  }));
  return { format: ARCHIVE_FORMAT, version: ARCHIVE_VERSION, items };
}

export function creditsText(assets: AssetView[], items: LibraryItem[]) {
  const credits = ["MerQato Editorial Studio — Artwork Library", "", "Original files in the artwork folder.",
    "To restore, choose Artwork Library → Upload artwork → Restore ZIP in another studio.",
    "Keep the archive private. Publication drafts, settings and passwords are not included.", ""];
  assets.forEach((a, i) => {
    const label = { studio: "Studio collection · AI-assisted illustration", upload: "Uploaded artwork", ink: "Photo to ink" }[a.source];
    credits.push(items[i].file, a.name, `${kindLabel(a.kind)} · ${dimensions(a)} px`,
      `Source: ${label}`, `Credit: ${a.credit || "Not supplied"}`, a.subject, a.description, "");
  });
  return credits.join("\r\n");
}

// Supply a conservative fallback as well as the actual UTF-8 name for older
// browsers, mobile web views and “Save image as” on an inline original.
export function contentDisposition(name: string, mode: "inline" | "attachment" = "attachment") {
  const ascii = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_");
  const utf8 = encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${mode}; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}
