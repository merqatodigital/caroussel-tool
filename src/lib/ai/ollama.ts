import { record, type Catalogue, type ChatRequest, type EditorialModel, type WritingModel, modelId, WritingError } from "./models";

// Only a loopback destination is accepted from the browser. Server locations
// are controlled by the operator's environment, never an arbitrary proxy URL.
export function ollamaOrigin(raw: string, fromDevice = true) {
  const message = fromDevice ? "Enter a local address such as http://127.0.0.1:11434." : "Check OLLAMA_BASE_URL on the studio server.";
  let url: URL;
  try { url = new URL(raw.trim()); } catch { throw new WritingError(message); }
  if (!/^https?:$/.test(url.protocol) || url.search || url.hash || url.password || url.username ||
    !/^\/(?:v1\/?|api\/?)?$/.test(url.pathname) || (fromDevice && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) {
    throw new WritingError(message);
  }
  return url.origin;
}

function nonLocal(item: Record<string, unknown>, id: string) {
  return Boolean(item.remote_host || item.remote_model || item.cloud === true || /(?:^|:|-)cloud(?:$|:|-)/i.test(id));
}

async function ollamaAPI(origin: string, method: "tags" | "show" | "chat", data?: Record<string, unknown>): Promise<Record<string, unknown>> {
  const waiting = method === "chat";
  try {
    const res = await fetch(`${origin}/api/${method}`, {
      method: data ? "POST" : "GET", cache: "no-store", credentials: "omit", redirect: "error",
      referrerPolicy: "no-referrer", signal: AbortSignal.timeout(waiting ? 180_000 : 8_000),
      ...(data ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {}),
    });
    if (res.status === 403) throw new WritingError("Ollama refused this studio’s origin. Check OLLAMA_ORIGINS and restart Ollama.", 403);
    if (res.status === 404 && method !== "tags") throw new WritingError("Ollama couldn’t find that model. Refresh the installed list.", 404);
    if (!res.ok) throw new WritingError(`Ollama returned ${res.status}. Check the server and chosen chat model.`, 502);
    const body = await res.json();
    if (!record(body) || body.error) throw new WritingError("Ollama didn’t return a valid response.", 502);
    return body;
  } catch (error) {
    if (error instanceof WritingError) throw error;
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new WritingError(waiting ? "Ollama took too long to write. Try a smaller model." : "Ollama did not answer in time. Check the address and try again.", 504);
    }
    throw new WritingError("Can’t reach Ollama. Start Ollama and check the local address and browser permissions.", 503);
  }
}

export async function ollamaCatalogue(origin: string): Promise<Catalogue> {
  const body = await ollamaAPI(origin, "tags");
  if (!Array.isArray(body.models)) throw new WritingError("No Ollama model list was returned. Check the local address.", 502);
  const models: WritingModel[] = [];
  for (const row of body.models) {
    if (!record(row)) continue;
    const id = row.model || row.name;
    if (!modelId(id) || nonLocal(row, id) || /embed|(?:^|\/)bge-|rerank/i.test(id)) continue;
    if (Array.isArray(row.capabilities) && !row.capabilities.includes("completion")) continue;
    const details = record(row.details) ? row.details : {};
    if (models.some((m) => m.id === id)) continue;
    models.push({ id, name: id, owner: "ollama", tier: "local", size: typeof row.size === "number" ? row.size : undefined,
      parameters: typeof details.parameter_size === "string" ? details.parameter_size : undefined, json: true });
  }
  return { models, checkedAt: Date.now(), verified: true };
}

export async function checkOllamaModel(origin: string, model: string) {
  if (!modelId(model) || nonLocal({}, model)) throw new WritingError("Choose an installed, local chat model.");
  const data = await ollamaAPI(origin, "show", { model });
  if (nonLocal(data, model)) throw new WritingError("This model runs in Ollama Cloud. Select an installed local model instead.");
  if (Array.isArray(data.capabilities) && !data.capabilities.includes("completion")) {
    throw new WritingError("This model does not write text. Select an Ollama chat model instead.");
  }
}

export function createOllamaModel(origin: string, model: string): EditorialModel {
  return {
    name: `${model} via Ollama`,
    async complete(req: ChatRequest) {
      // Do not send a brief before checking that this tag is still local.
      await checkOllamaModel(origin, model);
      const response = await ollamaAPI(origin, "chat", {
        model, stream: false, ...(req.json && { format: "json" }),
        messages: [{ role: "system", content: req.system }, { role: "user", content: req.user }],
        options: { temperature: req.temperature ?? 0.5 },
      });
      const text = record(response.message) && response.message.content;
      if (typeof text !== "string" || !text.trim()) throw new WritingError("Ollama returned no text. Try another local model.", 502);
      return text;
    },
  };
}
