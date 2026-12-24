import { NextResponse } from "next/server";
import { updatePage } from "@/lib/services";
import { templateById, ACCENTS, TEMPLATES } from "@/lib/brand";
import type { AccentKey, ImageSlotState, PageContent } from "@/lib/types";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

// Editable page fields only. Role, position and brand tokens are fixed by the system.
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as Partial<{
    templateId: string;
    accent: AccentKey;
    content: PageContent;
    images: Record<string, ImageSlotState>;
  }>;
  const patch: Record<string, unknown> = {};
  if (body.templateId && TEMPLATES.some((t) => t.id === body.templateId)) {
    patch.templateId = templateById(body.templateId).id;
  }
  if (body.accent && body.accent in ACCENTS) patch.accent = body.accent;
  if (body.content && typeof body.content === "object") {
    const c = body.content;
    patch.content = {
      ...c,
      headline: String(c.headline ?? "").slice(0, 400),
      body: Array.isArray(c.body) ? c.body.map((p) => String(p)).slice(0, 6) : [],
    };
  }
  if (body.images && typeof body.images === "object") patch.images = body.images;
  const page = await updatePage(Number(id), patch);
  if (!page) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ page });
}
