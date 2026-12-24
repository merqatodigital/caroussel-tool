import { getSetting, getAssetView, setSetting } from "@/lib/services";
import { configuration } from "@/lib/ai/config.server";
import { record, WritingError } from "@/lib/ai/models";
import { failureResponse, changeModel } from "@/lib/ai/settings.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  try {
    const [{ view }, brand] = await Promise.all([
      configuration(), getSetting<{ logoAssetId: number | null }>("brand", { logoAssetId: null }),
    ]);
    return Response.json({ ai: view, brand: { logoAssetId: brand.logoAssetId } }, { headers });
  } catch (e) { return failureResponse(e); }
}

export async function PUT(req: Request) {
  try {
    const body: unknown = await req.json().catch(() => null);
    if (!record(body)) throw new WritingError("Invalid settings request.");
    if (body.ai) {
      const result = await changeModel(body.ai);
      return Response.json({ ok: true, ...result }, { headers });
    }
    if (record(body.brand)) {
      const id = body.brand.logoAssetId;
      if (id !== null && (typeof id !== "number" || !Number.isInteger(id) || id < 1 || id > 2147483647 || (await getAssetView(id))?.kind !== "logo")) {
        throw new WritingError("Select the original logo from your library.");
      }
      await setSetting("brand", { logoAssetId: id });
      return Response.json({ ok: true }, { headers });
    }
    throw new WritingError("Choose a setting to update.");
  } catch (e) { return failureResponse(e); }
}
