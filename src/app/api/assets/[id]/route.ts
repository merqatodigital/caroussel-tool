import { NextResponse } from "next/server";
import sharp from "sharp";
import { getAssetBinary, getAssetView, updateAsset, deleteAsset, type AssetPatch } from "@/lib/services";
import { downloadName, isKind, subjectValue } from "@/lib/artwork";
import { contentDisposition } from "@/lib/artwork-transfer";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };
const notFound = () => NextResponse.json({ error: "Artwork not found." }, { status: 404 });

function idNumber(raw: string) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : null;
}

// The default response is always the original. Previews are for the library only.
export async function GET(req: Request, { params }: Ctx) {
  const id = idNumber((await params).id);
  if (!id) return notFound();
  const row = await getAssetBinary(id);
  if (!row) return notFound();
  const opts = new URL(req.url).searchParams;
  const attachment = opts.has("download");
  const thumb = !attachment && opts.has("preview")
    ? await sharp(row.data, { limitInputPixels: 64_000_000 }).autoOrient()
      .resize(720, 540, { fit: "inside", withoutEnlargement: true }).webp({ quality: 87 }).toBuffer().catch(() => null)
    : null;
  const bytes = thumb ?? row.data;
  const mimeType = thumb ? "image/webp" : row.mimeType;
  const file = downloadName({ name: row.name, mimeType });
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(bytes.byteLength),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": attachment ? "private, no-store, no-transform" : "private, max-age=86400, no-transform",
      "Content-Disposition": contentDisposition(file, attachment ? "attachment" : "inline"),
    },
  });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const id = idNumber((await params).id);
  if (!id) return notFound();
  const existing = await getAssetView(id);
  if (!existing) return notFound();
  const body = (await req.json().catch(() => null)) as AssetPatch | null;
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid artwork details." }, { status: 400 });
  const patch: AssetPatch = {};
  if (typeof body.saved === "boolean") patch.saved = body.saved;
  if (!existing.studioKey) {
    if (typeof body.name === "string" && body.name.trim()) patch.name = body.name.trim().slice(0, 160);
    if (typeof body.kind === "string" && isKind(body.kind) && existing.source !== "ink") patch.kind = body.kind;
    if (typeof body.subject === "string") patch.subject = subjectValue(body.subject);
    if (typeof body.description === "string") patch.description = body.description.trim().slice(0, 400);
    if (typeof body.credit === "string") patch.credit = body.credit.trim().slice(0, 160);
  }
  if (!Object.keys(patch).length) return NextResponse.json({ error: existing.studioKey ? "Studio originals are read-only." : "Nothing to change." }, { status: 400 });
  const asset = await updateAsset(id, patch);
  return asset ? NextResponse.json({ asset }) : notFound();
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const id = idNumber((await params).id);
  if (!id) return notFound();
  const blocked = await deleteAsset(id);
  if (blocked) return NextResponse.json({ error: blocked.error }, { status: blocked.status });
  return NextResponse.json({ ok: true });
}
