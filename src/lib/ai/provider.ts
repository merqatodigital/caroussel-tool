import { configuration } from "./config.server";
import { liveCatalogue, providerJSON, verifyModel } from "./catalogue.server";
import { OPENROUTER, WritingError, modelId, record, type EditorialModel, type ChatRequest } from "./models";
import { createOllamaModel, ollamaOrigin } from "./ollama";

// A caller can request the saved writer or explicitly opt out. The browser
// cannot provide an arbitrary endpoint/model to use with a server credential.
export async function selectWriter(target: unknown, allowDeviceDraft = false): Promise<EditorialModel | null> {
  if (record(target) && target.provider === "manual") return null;
  if (record(target) && target.provider === "device") {
    const answer = target.output;
    if (!allowDeviceDraft || !modelId(target.model) || typeof answer !== "string" || !answer.trim() || answer.length > 100_000) {
      throw new WritingError("The local model didn’t return a usable draft. Try again or draft without AI.");
    }
    // Device inference has already completed. The same parser and brand constraints
    // will be applied to the text without forwarding it to any remote provider.
    return { name: `${target.model} via Ollama on this computer`, complete: async () => answer };
  }
  const config = await configuration();
  const { provider, model, configured } = config.view;
  if (target !== undefined && (!record(target) || target.provider !== provider || target.model !== model)) {
    throw new WritingError("The active writing model changed. Refresh the studio before drafting.", 409);
  }
  if (provider === "manual" || !configured) return null;
  if (provider === "ollama") return createOllamaModel(ollamaOrigin(config.localBase, false), model);
  const router = provider === "openrouter";
  const label = router ? "OpenRouter" : "the configured provider";
  const base = router ? OPENROUTER : config.view.custom.baseUrl;
  const key = router ? config.routerKey : config.customKey;
  return {
    name: `${model} via ${label}`,
    async complete(req: ChatRequest) {
      // Verify current pricing/availability immediately before sending any copy.
      // Never substitute a different model or try a paid fallback.
      const current = router ? await verifyModel(config, await liveCatalogue(provider, config)) : undefined;
      const payload = {
        model, stream: false,
        messages: [{ role: "system", content: req.system }, { role: "user", content: req.user }],
        ...(current?.temperature !== false ? { temperature: req.temperature ?? 0.5 } : {}),
        ...(req.json && current?.json !== false ? { response_format: { type: "json_object" } } : {}),
        ...(router && current?.tier === "free" ? { provider: { max_price: { prompt: 0, completion: 0, request: 0 } } } : {}),
      };
      const data = await providerJSON(`${base}/chat/completions`, key, label, payload);
      const first = record(data) && Array.isArray(data.choices) ? data.choices[0] : null;
      const text = first?.message?.content;
      if (typeof text !== "string" || !text.trim() || text.length > 100_000) {
        throw new WritingError("The model didn’t return usable text. Try a different writing model.", 502);
      }
      return text;
    },
  };
}
