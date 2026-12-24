import { browseCatalogue } from "@/lib/ai/catalogue.server";
import { configuration, sanitizeKey } from "@/lib/ai/config.server";
import { isServerProvider, record, WritingError } from "@/lib/ai/models";
import { failureResponse } from "@/lib/ai/settings.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function sync(provider: unknown, apiKey?: unknown) {
  if (!isServerProvider(provider)) throw new WritingError("Unknown writing provider.");
  const config = await configuration();
  const candidate = sanitizeKey(apiKey);
  if (candidate && provider !== "openrouter") throw new WritingError("Only OpenRouter accepts a key here.");
  const catalogue = await browseCatalogue(provider, candidate ? { ...config, routerKey: candidate } : config, !!candidate);
  return Response.json(catalogue, { headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(req: Request) {
  try {
    return await sync(new URL(req.url).searchParams.get("provider") ?? "openrouter");
  } catch (e) { return failureResponse(e); }
}

// A pending key can be verified without being stored. No secrets in URLs.
export async function POST(req: Request) {
  try {
    const body: unknown = await req.json().catch(() => null);
    if (!record(body)) throw new WritingError("Invalid catalogue request.");
    return await sync(body.provider, body.apiKey);
  } catch (e) { return failureResponse(e); }
}
