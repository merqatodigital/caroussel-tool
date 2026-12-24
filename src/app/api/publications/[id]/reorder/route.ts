import { NextResponse } from "next/server";
import { reorderPages, getPublication } from "@/lib/services";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

// Body: { order: number[] } — page ids in their new sequence.
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { order?: number[] };
  const publicationId = Number(id);
  const current = await getPublication(publicationId);
  if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const existing = current.pages.map((p) => p.id);
  const order = (body.order ?? []).filter((x) => existing.includes(x));
  if (order.length !== existing.length) {
    return NextResponse.json({ error: "Order must list every page once." }, { status: 400 });
  }
  const pub = await reorderPages(publicationId, order);
  return NextResponse.json({ publication: pub });
}
