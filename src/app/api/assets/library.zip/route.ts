import { Readable } from "node:stream";
import { ZipFile } from "yazl";
import { getAssetBinary, listAssets } from "@/lib/services";
import { contentDisposition, creditsText, libraryManifest, MANIFEST, zipName } from "@/lib/artwork-transfer";
import type { AssetView } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(message: string, status: number) {
  return new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

function* chunks(data: Buffer) {
  for (let p = 0; p < data.length; p += 64 * 1024) yield data.subarray(p, p + 64 * 1024);
}

// Stream using the original byte count. Reading each DB value only when its
// entry is reached keeps memory proportional to an image, not the entire ZIP.
async function archiveResponse(assets: AssetView[], saved: boolean) {
  const manifest = libraryManifest(assets);
  const archive = new ZipFile();
  const output = archive.outputStream as Readable;
  output.on("error", () => { /* propagated to the response stream by toWeb */ });
  archive.on("error", (err: Error) => output.destroy(err));
  archive.addBuffer(Buffer.from(JSON.stringify(manifest, null, 2)), MANIFEST, { compress: false });
  archive.addBuffer(Buffer.from(creditsText(assets, manifest.items)), "credits.txt", { compress: false });
  manifest.items.forEach((entry, i) => {
    archive.addReadStreamLazy(entry.file, { compress: false, size: entry.sizeBytes, mtime: new Date(entry.createdAt) }, (next) => {
      if (output.destroyed) return;
      getAssetBinary(assets[i].id).then((original) => {
        if (output.destroyed) return;
        if (!original || original.data.byteLength !== entry.sizeBytes) throw new Error("The library changed during download. Please retry.");
        next(null, Readable.from(chunks(original.data), { objectMode: false }));
      }).catch((e) => archive.emit("error", e));
    });
  });
  const bytes = await new Promise<number>((resolve) => {
    // With STORE and known entry sizes, yazl reports the exact final length.
    archive.end({ forceZip64Format: false, comment: "" }, (size = -1) => resolve(size));
  });
  const headers = new Headers({
    "Content-Type": "application/zip",
    "Content-Disposition": contentDisposition(zipName(assets.length, saved)),
    "Cache-Control": "private, no-store, no-transform",
    "X-Content-Type-Options": "nosniff",
    "X-Artwork-Count": String(assets.length),
  });
  if (bytes > 0) headers.set("Content-Length", String(bytes));
  const stream = Readable.toWeb(output, { strategy: { highWaterMark: 256 * 1024, size: (chunk) => chunk.byteLength } });
  return new Response(stream as ReadableStream<Uint8Array>, { headers });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const selected = params.get("ids");
  const saved = params.get("saved") === "1";
  if (selected !== null && !/^[1-9]\d{0,9}(,[1-9]\d{0,9})*$/.test(selected)) {
    return errorResponse("Invalid artwork selection. Refresh your library and try again.", 400);
  }
  try {
    const library = await listAssets();
    let items = saved ? library.filter((a) => a.saved) : library;
    if (selected) {
      const byId = new Map(items.map((a) => [a.id, a]));
      const ids = [...new Set(selected.split(",").map(Number))];
      items = ids.flatMap((id) => byId.get(id) ?? []);
      if (items.length !== ids.length) return errorResponse("An artwork is no longer in this selection. Refresh your library and try again.", 404);
    }
    if (!items.length) return errorResponse("There are no images to download in this view.", 404);
    return await archiveResponse(items, saved);
  } catch {
    return errorResponse("The artwork archive could not be prepared. Refresh the library or download one original at a time.", 500);
  }
}
