import { NextResponse } from "next/server";
import { listExports, recordExport } from "@/lib/services";

export const runtime = "nodejs";

export async function GET() {
  const items = await listExports();
  return NextResponse.json({ exports: items });
}

// Called by the browser after a file is generated and downloaded.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    publicationId?: number | null;
    publicationTitle?: string;
    format?: string;
    kind?: string;
    fileName?: string;
    pageCount?: number;
    width?: number;
    height?: number;
  } | null;
  if (!body?.publicationTitle || !body.fileName || !body.kind || !body.format) {
    return NextResponse.json({ error: "Missing export details." }, { status: 400 });
  }
  const row = await recordExport({
    publicationId: body.publicationId ?? null,
    publicationTitle: body.publicationTitle.slice(0, 200),
    format: body.format,
    kind: body.kind,
    fileName: body.fileName.slice(0, 200),
    pageCount: Number(body.pageCount ?? 0),
    width: Number(body.width ?? 0),
    height: Number(body.height ?? 0),
  });
  return NextResponse.json({ export: row }, { status: 201 });
}
