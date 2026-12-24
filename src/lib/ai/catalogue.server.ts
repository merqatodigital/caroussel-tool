import { getSetting, setSetting } from "@/lib/services";
import { OPENROUTER, WritingError, record, parseCatalogue, writingMessage, type Catalogue, type ServerProvider } from "./models";
import type { Resolved } from "./config.server";
import { ollamaCatalogue, ollamaOrigin, checkOllamaModel } from "./ollama";

const CACHE = "ai:public-writing-models:v1";
const publicFilters = "?input_modalities=text&output_modalities=text&endpoints=/api/v1/chat/completions&sort=most-popular";

export function providerFailure(status: number, provider: string) {
  if (status === 401 || status === 403) return new WritingError(`${provider} rejected the key or denied access. Check the key and account permissions.`, 401);
  if (status === 402) return new WritingError(`${provider} needs more credits for this request. Check your balance or choose a free model.`, 402);
  if (status === 429) return new WritingError(`${provider} rate limit reached. Wait a moment or choose another model.`, 429);
  if (status === 404) return new WritingError(`The model or endpoint is no longer available on ${provider}. Refresh the list.`, 404);
  if (status >= 500) return new WritingError(`${provider} is temporarily unavailable. Try again in a moment.`, 503);
  return new WritingError(`${provider} couldn’t handle the request (${status}). Check the model and try again.`, 400);
}

// Redirects are not followed: a provider's credentials only go to its configured origin.
export async function providerJSON(url: string, key: string, label: string, payload?: object): Promise<unknown> {
  try {
    const response = await fetch(url, {
      method: payload ? "POST" : "GET", cache: "no-store", redirect: "error",
      signal: AbortSignal.timeout(payload ? 120_000 : 14_000),
      headers: {
        Accept: "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}),
        ...(payload ? { "Content-Type": "application/json" } : {}),
        ...(url.startsWith(`${OPENROUTER}/`) ? { "X-OpenRouter-Title": "MerQato Editorial Studio" } : {}),
      },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
    if (!response.ok) throw providerFailure(response.status, label);
    const value: unknown = await response.json();
    if (record(value) && value.error) {
      const code = record(value.error) ? Number(value.error.code) : 0;
      throw providerFailure(Number.isInteger(code) && code >= 400 && code <= 599 ? code : 502, label);
    }
    return value;
  } catch (e) {
    if (e instanceof WritingError) throw e;
    if (e instanceof Error && e.name === "TimeoutError") throw new WritingError(`${label} took too long to respond. Try again.`, 504);
    throw new WritingError(`Could not reach ${label}. Check the connection and try again.`, 503);
  }
}

export async function liveCatalogue(provider: ServerProvider, config: Resolved, checkNewKey = false): Promise<Catalogue> {
  if (provider === "ollama") return ollamaCatalogue(ollamaOrigin(config.localBase, false));
  const custom = provider === "custom";
  const key = custom ? config.customKey : config.routerKey;
  if (custom && !config.view.custom.baseUrl) throw new WritingError("Set AI_BASE_URL on the studio server for a custom provider.");
  if (!custom && key && checkNewKey) {
    const result = await providerJSON(`${OPENROUTER}/key`, key, "OpenRouter");
    if (!record(result) || !record(result.data) || result.data.disabled === true) {
      throw new WritingError("OpenRouter could not validate this key. Check the key and try again.", 401);
    }
  }
  const url = custom ? `${config.view.custom.baseUrl}/models`
    : key ? `${OPENROUTER}/models/user?output_modalities=text&sort=most-popular` : `${OPENROUTER}/models${publicFilters}`;
  const data = await providerJSON(url, key, custom ? "The custom provider" : "OpenRouter");
  const models = parseCatalogue(data, custom);
  if (!models.length) throw new WritingError("No writing models are available. Check your provider permissions and refresh.", 422);
  return { models, checkedAt: Date.now(), verified: custom || !!key };
}

// Saving and activating always require current provider data. Never select the
// next model by index, or promote a formerly free selection to a paid one.
export async function verifyModel(config: Resolved, live: Catalogue) {
  const { provider, model } = config.view;
  const found = live.models.find((m) => m.id === model);
  if (!found) throw new WritingError("The selected model isn’t in the current list. Refresh and choose another model.", 409);
  if (provider === "openrouter" && config.view.openrouter.freeOnly && found.tier !== "free") {
    throw new WritingError("This selection is no longer free. Choose another free model or explicitly select a paid one.", 409);
  }
  if (provider === "ollama") await checkOllamaModel(ollamaOrigin(config.localBase, false), model);
  return found;
}

// Cache only the public, sanitised catalogue. A stale list can be browsed during
// an outage, but never signals connection success or authorises a new selection.
export async function browseCatalogue(provider: ServerProvider, config: Resolved, candidate = false): Promise<Catalogue> {
  let live: Catalogue;
  try {
    live = await liveCatalogue(provider, config, candidate);
    if (provider === "ollama" && config.view.provider === "ollama" && config.view.model && live.models.some((m) => m.id === config.view.model)) {
      try { await verifyModel(config, live); }
      catch (e) { return { ...live, verified: false, warning: writingMessage(e) }; }
    }
  } catch (e) {
    if (provider !== "openrouter" || candidate) throw e;
    const cached = await getSetting<Partial<Catalogue>>(CACHE, {});
    if (cached.models?.length && cached.checkedAt) {
      return { models: cached.models, checkedAt: cached.checkedAt, verified: false, cached: true, warning: writingMessage(e) };
    }
    throw e;
  }
  if (provider === "openrouter" && !config.routerKey) {
    // Cache failure must not turn a good network response into a failed sync.
    await setSetting(CACHE, { models: live.models, checkedAt: live.checkedAt }).catch(() => undefined);
  }
  return live;
}
