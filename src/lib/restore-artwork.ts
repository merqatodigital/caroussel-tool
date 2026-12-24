import type { ZipEntry } from "unzipit";
import { FILE_LIMIT, IMAGE_TYPES, isKind, subjectValue } from "@/lib/artwork";
import { addArtwork, patchArtwork, type ImportResult } from "@/lib/artwork-client";
import { ARCHIVE_FORMAT, ARCHIVE_VERSION, MANIFEST, type LibraryItem } from "@/lib/artwork-transfer";
import type { AssetView } from "@/lib/types";

export type RestoreItem = { item: LibraryItem; entry: ZipEntry };
const invalid = "Choose a MerQato artwork ZIP with its original manifest. For older archives, unzip them first and upload the images.";
const bad = "The file list doesn’t match this ZIP. Download a new artwork backup and try again.";

function validItem(v: unknown): v is LibraryItem {
  if (!v || typeof v !== "object") return false;
  const item = v as LibraryItem;
  return typeof item.file === "string" && /^artwork\/\d+-[\p{L}\d_-]+\.(png|jpg|gif|webp)$/u.test(item.file)
    && typeof item.name === "string" && item.name.length <= 160 && Boolean(item.name.trim())
    && typeof item.kind === "string" && isKind(item.kind)
    && typeof item.subject === "string" && typeof item.credit === "string" && typeof item.description === "string"
    && ["ink", "studio", "upload"].includes(item.source)
    && (typeof item.studioKey === "string" || item.studioKey === null)
    && IMAGE_TYPES.split(",").includes(item.mimeType) && typeof item.saved === "boolean"
    && Number.isInteger(item.sizeBytes) && item.sizeBytes > 0 && item.sizeBytes <= FILE_LIMIT;
}

// Inspect the central directory on the device before sending any artwork. The
// studio writes STORE entries, so never inflate arbitrary compressed data here.
export async function inspectBackup(file: File): Promise<RestoreItem[]> {
  const { unzipRaw } = await import("unzipit");
  const { entries } = await unzipRaw(file).catch(() => { throw new Error(invalid); });
  const byName = new Map(entries.map((entry) => [entry.name, entry]));
  const meta = byName.get(MANIFEST);
  if (!meta) throw new Error(invalid);
  if (meta.size > 8 * 1024 * 1024 || entries.length > 5002) throw new Error("Import smaller sets of up to 5,000 images at a time.");
  if (byName.size !== entries.length || entries.some((e) => e.encrypted || e.isDirectory || e.compressionMethod !== 0 || e.size !== e.compressedSize)) throw new Error(bad);
  const data = await meta.json().catch(() => null);
  if (data?.format !== ARCHIVE_FORMAT || data.version !== ARCHIVE_VERSION || !Array.isArray(data.items) || !data.items.length) throw new Error(invalid);
  if (entries.length !== data.items.length + 2 || !byName.has("credits.txt")) throw new Error(bad);
  const used = new Set<string>();
  let total = 0;
  return data.items.map((item: unknown) => {
    if (!validItem(item) || used.has(item.file)) throw new Error(bad);
    used.add(item.file);
    const entry = byName.get(item.file);
    total += item.sizeBytes;
    if (!entry || entry.size !== item.sizeBytes || total > file.size) throw new Error(bad);
    return { item, entry };
  });
}

// Match by stable studio key or original binary content. Never trust an old
// database id, overwrite a title, remove a bookmark or activate an imported logo.
export async function restoreOne({ item, entry }: RestoreItem, current: AssetView[]): Promise<ImportResult> {
  const studio = item.source === "studio" && item.studioKey ? current.find((a) => a.studioKey === item.studioKey) : null;
  let result: ImportResult;
  if (studio) {
    result = { asset: studio, duplicate: true };
  } else {
    const blob = await entry.blob(item.mimeType);
    if (blob.size !== item.sizeBytes) throw new Error(bad);
    const image = new File([blob], item.file.split("/")[1], { type: item.mimeType });
    result = await addArtwork(image, {
      name: item.name, kind: item.kind, subject: subjectValue(item.subject), credit: item.credit, description: item.description,
    }, item.source === "ink" ? "ink" : "upload");
  }
  if (item.saved && !result.asset.saved) result.asset = await patchArtwork(result.asset.id, { saved: true });
  return result;
}
