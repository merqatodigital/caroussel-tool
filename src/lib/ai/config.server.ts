import { getSetting, setSetting } from "@/lib/services";
import { DEFAULT_OLLAMA, OPENROUTER, WritingError, isServerProvider, modelId, type KeySource, type WritingSettings } from "./models";
import { ollamaOrigin } from "./ollama";

// Server-only persisted settings, with distinct credentials for each provider.
// Read v1 settings in place until the owner explicitly saves a change.
type Stored = {
  provider?: WritingSettings["provider"];
  openrouter?: { model?: string; apiKey?: string; freeOnly?: boolean };
  ollama?: { model?: string };
  custom?: { baseUrl?: string; model?: string; apiKey?: string };
  baseUrl?: string; model?: string; apiKey?: string;
};

function keySource(stored?: string, environment?: string): KeySource {
  return stored ? "studio" : environment ? "environment" : "none";
}

function isOpenRouter(url?: string) {
  if (!url) return false;
  try { return new URL(url).hostname === "openrouter.ai"; } catch { return false; }
}
function isOllama(url?: string) {
  if (!url) return false;
  try { return ollamaOrigin(url) && new URL(url).port === "11434"; } catch { return false; }
}
function trustedBase(url?: string) {
  if (!url) return "";
  try {
    const endpoint = new URL(url);
    if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash || !/^https?:$/.test(endpoint.protocol)) return "";
    return endpoint.href.replace(/\/+$/, "");
  } catch { return ""; }
}
export function sanitizeKey(key: unknown) {
  if (key == null || key === "") return "";
  if (typeof key !== "string" || !/^[!-~]{1,512}$/.test(key.trim())) throw new WritingError("Paste just the API key, without spaces or a Bearer prefix.");
  return key.trim();
}
function validId(input?: string) { return modelId(input) ? input : ""; }

export async function readPreferences(): Promise<Stored> {
  const old = await getSetting<Stored>("ai", {});
  if (old.provider === "manual" || isServerProvider(old.provider)) return old;
  const base = old.baseUrl?.trim() || process.env.AI_BASE_URL;
  if (isOpenRouter(base)) {
    return { openrouter: { model: validId(old.model), apiKey: old.apiKey } };
  }
  if (isOllama(base) && !old.apiKey) return { ollama: { model: validId(old.model) } };
  return { custom: { baseUrl: trustedBase(old.baseUrl), model: validId(old.model), apiKey: old.apiKey } };
}

export function resolvePreferences(stored: Stored) {
  const genericBase = trustedBase(process.env.AI_BASE_URL);
  const genericRouter = isOpenRouter(genericBase);
  const genericOllama = !!isOllama(genericBase) && !process.env.AI_API_KEY;
  const envRouterKey = process.env.OPENROUTER_API_KEY?.trim() || (genericRouter ? process.env.AI_API_KEY?.trim() : "");
  const envRouterModel = validId(process.env.OPENROUTER_MODEL) || (genericRouter ? validId(process.env.AI_MODEL) : "");
  const routerKey = stored.openrouter?.apiKey || envRouterKey || "";
  const routerModel = validId(stored.openrouter?.model) || envRouterModel || (routerKey ? "openrouter/free" : "");
  const localModel = validId(stored.ollama?.model) || validId(process.env.OLLAMA_MODEL) || (genericOllama ? validId(process.env.AI_MODEL) : "");
  const localBase = process.env.OLLAMA_BASE_URL || (genericOllama ? genericBase : DEFAULT_OLLAMA);
  const customBase = trustedBase(stored.custom?.baseUrl) || (!genericRouter && !genericOllama ? genericBase : "");
  const sameCustom = !!customBase && genericBase === customBase && !genericRouter;
  const envCustomKey = sameCustom ? process.env.AI_API_KEY?.trim() : "";
  const customModel = validId(stored.custom?.model) || (sameCustom ? validId(process.env.AI_MODEL) : "");
  const provider = stored.provider ?? (routerModel ? "openrouter" : localModel ? "ollama" : customBase && customModel ? "custom" : "manual");
  const model = { openrouter: routerModel, ollama: localModel, custom: customModel, manual: "" }[provider];
  const freeOnly = stored.openrouter?.model && stored.openrouter.freeOnly !== undefined
    ? stored.openrouter.freeOnly : routerModel.endsWith(":free") || routerModel === "openrouter/free";
  const openrouter = { model: routerModel, keySource: keySource(stored.openrouter?.apiKey, envRouterKey), freeOnly };
  const custom = { model: customModel, keySource: keySource(stored.custom?.apiKey, envCustomKey), baseUrl: customBase };
  const key = provider === "custom" ? custom.keySource : provider === "openrouter" ? openrouter.keySource : "none";
  const view: WritingSettings & { hasKey: boolean; keySource: KeySource; baseUrl: string; envConfigured: boolean } = {
    provider, model, openrouter, custom, ollama: { model: localModel },
    configured: !!model && (provider !== "openrouter" || !!routerKey) && (provider !== "custom" || !!customBase),
    // Preserve the non-sensitive v1 fields for existing clients.
    hasKey: key !== "none", keySource: key,
    baseUrl: provider === "custom" ? customBase : provider === "openrouter" ? OPENROUTER : "",
    envConfigured: !!(envRouterKey || process.env.OLLAMA_MODEL || (genericBase && process.env.AI_MODEL)),
  };
  return { view, routerKey, customKey: stored.custom?.apiKey || envCustomKey || "", localBase };
}

export type Resolved = ReturnType<typeof resolvePreferences>;
export async function configuration() { return resolvePreferences(await readPreferences()); }

export async function persistPreferences(stored: Stored) {
  // Only explicit, allowlisted values from validated requests reach this function.
  await setSetting("ai", stored);
}
