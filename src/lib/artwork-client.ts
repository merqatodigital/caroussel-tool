import { FILE_LIMIT, IMAGE_TYPES } from "@/lib/artwork";
import type { AssetView } from "@/lib/types";

export type ArtworkFields = Pick<AssetView, "name" | "description" | "credit" | "kind" | "subject">;
export type ImportResult = { asset: AssetView; duplicate?: boolean };

export function validateFile(file: File) {
  if (!IMAGE_TYPES.split(",").includes(file.type)) return "Choose a PNG, JPEG, WebP or GIF image.";
  if (!file.size || file.size > FILE_LIMIT) return "Each image must be non-empty and no larger than 12 MB.";
  return "";
}
export const fileTitle = (file: File) => file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 160);
export const fileSize = (bytes: number) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
export const messageOf = (e: unknown) => e instanceof Error ? e.message : "Something went wrong. Please try again.";

export async function getJSON<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw new Error(body?.error || "The studio couldn't complete this request. Please try again.");
  return body as T;
}

export async function addArtwork(file: File, fields: ArtworkFields, source: "ink" | "upload" = "upload") {
  const error = validateFile(file);
  if (error) throw new Error(error);
  const form = new FormData();
  form.append("file", file);
  form.append("source", source);
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  return getJSON<ImportResult>("/api/assets", { method: "POST", body: form });
}

export async function patchArtwork(id: number, fields: Partial<ArtworkFields & { saved: boolean }>) {
  const response = await getJSON<ImportResult>(`/api/assets/${id}`, {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fields),
  });
  return response.asset;
}
