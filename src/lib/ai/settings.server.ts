import { liveCatalogue, verifyModel } from "./catalogue.server";
import { persistPreferences, readPreferences, resolvePreferences, sanitizeKey } from "./config.server";
import { isServerProvider, modelId, record, WritingError, type ModelReceipt } from "./models";

export function failureResponse(e: unknown) {
  const controlled = e instanceof WritingError;
  return Response.json({ error: controlled ? e.message : "The model settings could not be processed. Please try again." }, {
    status: controlled ? e.status : 500, headers: { "Cache-Control": "no-store" },
  });
}

export async function changeModel(input: unknown): Promise<ModelReceipt> {
  if (!record(input)) throw new WritingError("Provide model settings.");
  const current = await readPreferences();
  const initial = resolvePreferences(current);
  // Compatibility with old OpenRouter settings forms. No browser request can
  // change the server's trusted custom URL, including while retaining a key.
  const selected = input.provider ?? (typeof input.baseUrl === "string" && /^https:\/\/openrouter\.ai(?:\/api\/v1)?\/?$/i.test(input.baseUrl) ? "openrouter" : undefined);
  if (selected === "manual") {
    const next = { ...current, provider: selected } as const;
    await persistPreferences(next);
    return { ai: resolvePreferences(next).view };
  }
  if (!isServerProvider(selected)) throw new WritingError("Choose OpenRouter, Ollama or an available studio provider.");
  const next = { ...current, provider: selected };
  const clearing = input.clearKey === true;
  const newKey = sanitizeKey(input.apiKey);
  const id = typeof input.model === "string" ? input.model.trim() : initial.view[selected].model;
  if (!clearing && !modelId(id)) throw new WritingError("Select an available writing model first.");
  if (selected === "openrouter") {
    next.openrouter = clearing ? { ...current.openrouter, apiKey: undefined } : {
      ...current.openrouter, model: id, freeOnly: input.freeOnly === true,
      ...(newKey ? { apiKey: newKey } : {}),
    };
  } else if (selected === "ollama") {
    if (newKey || clearing) throw new WritingError("Ollama does not use an API key.");
    next.ollama = { model: id };
  } else {
    if (!initial.view.custom.baseUrl) throw new WritingError("Configure AI_BASE_URL on the server first.");
    next.custom = clearing ? { ...current.custom, apiKey: undefined } : {
      ...current.custom, model: id, ...(newKey ? { apiKey: newKey } : {}),
    };
  }
  if (clearing) {
    // Do not activate the cleared provider if it wasn't the active one.
    const clean = { ...next, provider: initial.view.provider };
    await persistPreferences(clean);
    return { ai: resolvePreferences(clean).view };
  }

  const config = resolvePreferences(next);
  const catalogue = await liveCatalogue(selected, config, !!newKey);
  const match = await verifyModel(config, catalogue);
  if (selected === "openrouter") {
    if (!config.routerKey && initial.view.configured) throw new WritingError("Add a key to switch from your connected model to OpenRouter.");
    if (match.tier !== "free" && input.freeOnly !== false) {
      throw new WritingError("This model may use credits. Review its price and confirm the selection.", 409);
    }
    next.openrouter = { ...next.openrouter, freeOnly: match.tier === "free" };
  }
  // No mutation until the provider has verified the selection.
  await persistPreferences(next);
  return { ai: resolvePreferences(next).view, catalogue };
}
