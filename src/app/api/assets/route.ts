import { NextResponse } from "next/server";
import sharp from "sharp";
import { createAsset, findExistingAsset, listAssets } from "@/lib/services";
import { FILE_LIMIT, isKind, subjectValue } from "@/lib/artwork";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const kind = new URL(req.url).searchParams.get("kind");
  const assets = await listAssets(kind && isKind(kind) ? kind : undefined);
  return NextResponse.json({ assets }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return NextResponse.json({ error: "Choose a non-empty image file." }, { status: 400 });
  if (file.size > FILE_LIMIT) return NextResponse.json({ error: "Each file must be 12 MB or less." }, { status: 413 });

  const data = Buffer.from(await file.arrayBuffer());
  const info = await sharp(data, { limitInputPixels: 64_000_000 }).metadata().catch(() => null);
  if (!info || !["jpeg", "png", "webp", "gif"].includes(info.format) || !info.width || !info.height) {
    return NextResponse.json({ error: "Use a valid PNG, JPEG, WebP or GIF image up to 64 megapixels." }, { status: 415 });
  }
  const requested = String(form.get("kind") ?? "photo");
  const kind = isKind(requested) ? requested : "photo";
  const existing = await findExistingAsset(data, kind);
  if (existing) return NextResponse.json({ asset: existing, duplicate: true });

  const asset = await createAsset({
    name: (String(form.get("name") ?? "").trim() || file.name.replace(/\.[^.]+$/, "") || "Untitled").slice(0, 160),
    kind,
    subject: subjectValue(String(form.get("subject") ?? "")),
    source: kind === "illustration" && form.get("source") === "ink" ? "ink" : "upload",
    mimeType: `image/${info.format}`,
    data,
    width: info.autoOrient?.width ?? info.width,
    height: info.pageHeight ?? info.autoOrient?.height ?? info.height,
    description: String(form.get("description") ?? "").trim().slice(0, 400),
    credit: String(form.get("credit") ?? "").trim().slice(0, 160),
  });
  return NextResponse.json({ asset, duplicate: false }, { status: 201 });
}
