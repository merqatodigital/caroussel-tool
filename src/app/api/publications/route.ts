import { NextResponse } from "next/server";
import { listPublications, createPublicationFromDraft, getAssetView } from "@/lib/services";
import { generateStory } from "@/lib/ai/agent";
import { selectWriter } from "@/lib/ai/provider";
import { failureResponse } from "@/lib/ai/settings.server";
import { freshSlot } from "@/lib/artwork";
import type { FormatKey } from "@/lib/types";
import { SERIES } from "@/lib/brand";

export const runtime = "nodejs";

export async function GET() {
  const items = await listPublications();
  return NextResponse.json({ publications: items });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    brief?: string; title?: string; series?: string; format?: FormatKey; subject?: string;
    coverAssetId?: number; writer?: unknown;
  } | null;
  const brief = typeof body?.brief === "string" ? body.brief.trim() : "";
  if (brief.length < 20 || brief.length > 30000) {
    return NextResponse.json({ error: "Use between 20 and 30,000 characters for the brief." }, { status: 400 });
  }
  const imageId = Number(body?.coverAssetId);
  const cover = Number.isInteger(imageId) && imageId > 0 && imageId <= 2147483647 ? await getAssetView(imageId) : null;
  if (body?.coverAssetId != null && (!cover || cover.kind === "logo")) {
    return NextResponse.json({ error: "Choose an available image as the cover." }, { status: 400 });
  }
  const series = SERIES.find((s) => s.slug === body?.series)?.slug ?? SERIES[0].slug;
  const format: FormatKey = body?.format === "tiktok" || body?.format === "facebook" ? body.format : "instagram";
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 150) : "";
  const subject = typeof body?.subject === "string" ? body.subject.trim().slice(0, 300) : "";
  try {
    const model = await selectWriter(body?.writer, true);
    const { draft, mode, note, connectionError } = await generateStory({ brief, title, series, subject }, model);
    // Images are placed after drafting. No image bytes are sent to a text model.
    if (cover) draft.images = { ...draft.images, cover: { art: freshSlot(cover) } };
    const publication = await createPublicationFromDraft(draft, brief, format);
    return NextResponse.json({ publication, mode, note, connectionError }, { status: 201 });
  } catch (e) { return failureResponse(e); }
}
