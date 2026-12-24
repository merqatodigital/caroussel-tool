import { NextResponse } from "next/server";
import { getPublication, updatePublication, deletePublication } from "@/lib/services";
import type { FormatKey, PublicationMeta, PublicationStatus } from "@/lib/types";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const pub = await getPublication(Number(id));
  if (!pub) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ publication: pub });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as Partial<{
    title: string;
    subtitle: string;
    series: string;
    issueNumber: number;
    issueDate: string;
    status: PublicationStatus;
    format: FormatKey;
    meta: PublicationMeta;
  }>;
  const patch: Record<string, unknown> = {};
  if (typeof body.title === "string") patch.title = body.title.toUpperCase();
  if (typeof body.subtitle === "string") patch.subtitle = body.subtitle;
  if (typeof body.series === "string") patch.series = body.series;
  if (typeof body.issueNumber === "number") patch.issueNumber = Math.max(1, Math.round(body.issueNumber));
  if (typeof body.issueDate === "string") patch.issueDate = body.issueDate;
  if (body.status && ["draft", "in_review", "approved"].includes(body.status)) patch.status = body.status;
  if (body.format && ["instagram", "facebook", "tiktok"].includes(body.format)) patch.format = body.format;
  if (body.meta) patch.meta = body.meta;
  const pub = await updatePublication(Number(id), patch);
  if (!pub) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ publication: pub });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  await deletePublication(Number(id));
  return NextResponse.json({ ok: true });
}
