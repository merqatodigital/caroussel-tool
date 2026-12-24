import { assistRequest, copyBrief, readSuggestion } from "@/lib/ai/assist";
import { record, WritingError } from "@/lib/ai/models";
import { selectWriter } from "@/lib/ai/provider";
import { failureResponse } from "@/lib/ai/settings.server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body: unknown = await req.json().catch(() => null);
    if (!record(body)) throw new WritingError("Choose a writing task.");
    const brief = copyBrief(body.copy);
    const writer = await selectWriter(body.writer);
    if (!writer) throw new WritingError("Choose and sync a writing model first.");
    const result = await writer.complete(assistRequest(brief));
    return Response.json({ suggestion: readSuggestion(result, brief) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return failureResponse(error); }
}
