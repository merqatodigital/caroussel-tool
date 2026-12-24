// Shared data only. Credentials never belong in a catalogue or a client view.
export const OPENROUTER = "https://openrouter.ai/api/v1";
export const DEFAULT_OLLAMA = "http://127.0.0.1:11434";
export type ServerProvider = "openrouter" | "ollama" | "custom";
export type ModelProvider = ServerProvider | "device";
export type Provider = ModelProvider | "manual";
export type KeySource = "studio" | "environment" | "none";
export type Tier = "free" | "paid" | "variable" | "local";

export const providerNames: Record<Provider, string> = {
  openrouter: "OpenRouter", device: "Ollama · This computer", ollama: "Ollama · Studio server",
  custom: "OpenAI-compatible", manual: "Without AI",
};

export type WritingModel = {
  id: string;
  name: string;
  owner: string;
  tier: Tier;
  context?: number;
  // USD per million text tokens, not the API's per-token unit.
  input?: number;
  output?: number;
  perRequest?: number;
  json?: boolean;
  temperature?: boolean;
  size?: number;
  parameters?: string;
};

export type Catalogue = {
  models: WritingModel[];
  checkedAt: number;
  verified: boolean;
  cached?: boolean;
  warning?: string;
};

export type WritingSettings = {
  provider: ServerProvider | "manual";
  model: string;
  configured: boolean;
  openrouter: { model: string; keySource: KeySource; freeOnly: boolean };
  ollama: { model: string };
  custom: { model: string; keySource: KeySource; baseUrl: string };
};

export type DeviceChoice = { model: string; origin: string };
export type WriterTarget = { provider: Provider; model: string };
export type ModelUpdate = {
  provider: ServerProvider | "manual";
  model?: string;
  apiKey?: string;
  clearKey?: boolean;
  freeOnly?: boolean;
};
export type ModelReceipt = { ai: WritingSettings; catalogue?: Catalogue };
export type ChatRequest = { system: string; user: string; json?: boolean; temperature?: number };
export interface EditorialModel {
  readonly name: string;
  complete(request: ChatRequest): Promise<string>;
}

// Only controlled, non-sensitive messages are suitable for publication notes
// and API responses. Never display an upstream error body, token or stack trace.
export class WritingError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export function writingMessage(error: unknown) {
  return error instanceof WritingError ? error.message : "The writing service didn’t respond. Refresh the models and try again.";
}
export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
export function modelId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z\d_~][a-z\d_.~:/+@-]{0,239}$/i.test(value) && !value.includes("..");
}
export function isServerProvider(value: unknown): value is ServerProvider {
  return value === "ollama" || value === "openrouter" || value === "custom";
}
export function isLocal(provider: Provider) { return provider === "device" || provider === "ollama"; }

function numeric(v: unknown): number | undefined {
  if ((typeof v !== "string" && typeof v !== "number") || !String(v).trim()) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
function price(v: unknown) {
  const n = numeric(v);
  return n === undefined ? undefined : Number((n * 1_000_000).toPrecision(10));
}
function freeRates(rates: Record<string, unknown>) {
  return ["prompt", "completion", "request", "internal_reasoning", "input_cache_read", "input_cache_write"]
    .every((k) => rates[k] == null || numeric(rates[k]) === 0);
}
function textPrice(pricing: unknown): Pick<WritingModel, "tier" | "input" | "output" | "perRequest"> {
  if (!record(pricing)) return { tier: "variable" };
  const input = price(pricing.prompt);
  const output = price(pricing.completion);
  const perRequest = numeric(pricing.request);
  // Negative values are routing-dependent prices, NOT a discount. Unknown or
  // additional text charges must never be shown as a free option.
  if (input == null || output == null) return { tier: "variable" };
  const overrides = Array.isArray(pricing.overrides) ? pricing.overrides : [];
  const free = freeRates(pricing) && overrides.every((entry) => record(entry) && freeRates(entry));
  if (!free && !input && !output && !perRequest) return { tier: "variable" };
  return { tier: free ? "free" : "paid", input, output, perRequest };
}

export function parseCatalogue(raw: unknown, custom = false): WritingModel[] {
  if (!record(raw) || !Array.isArray(raw.data)) throw new WritingError("The provider returned an unreadable model list.", 502);
  const seen = new Set<string>();
  const models: WritingModel[] = [];
  for (const m of raw.data) {
    if (!record(m) || !modelId(m.id) || seen.has(m.id)) continue;
    const arch = record(m.architecture) ? m.architecture : {};
    if (Array.isArray(arch.input_modalities) && !arch.input_modalities.includes("text")) continue;
    if (Array.isArray(arch.output_modalities) && !arch.output_modalities.includes("text")) continue;
    if (Array.isArray(m.endpoints) && m.endpoints.length && !m.endpoints.includes("/api/v1/chat/completions")) continue;
    if (typeof arch.modality === "string" && arch.modality.includes("->") && !arch.modality.split("->")[1].includes("text")) continue;
    if (/^(?:text-embedding|whisper|tts-|dall-e|gpt-image)/i.test(m.id)) continue;
    const params = Array.isArray(m.supported_parameters) ? m.supported_parameters : null;
    const name = typeof m.name === "string" && m.name.trim() ? m.name.trim() : m.id;
    const owner = m.id.split("/")[0].replace(/^~/, "");
    const pricing = textPrice(m.pricing);
    // Sound/image generators that expose a text transcript are not writers.
    if (Array.isArray(arch.output_modalities) && arch.output_modalities.length > 1 && !pricing.input && !pricing.output && pricing.perRequest) continue;
    models.push({
      id: m.id, name: name.replace(/\s*\(free\)\s*$/i, "").slice(0, 160), owner, ...pricing,
      context: numeric(m.context_length),
      json: params ? params.includes("response_format") || params.includes("structured_outputs") : custom,
      temperature: !params || params.includes("temperature"),
    });
    seen.add(m.id);
  }
  return models;
}

export function contextLabel(n?: number) {
  if (!n) return "—";
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}
export function priceLabel(value?: number) {
  if (value === undefined) return "Variable";
  if (value > 0 && value < 0.0001) return "<$0.0001";
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
}
export function rateSummary(m: WritingModel) {
  if (m.tier === "local") return "Local model · No API credits";
  if (m.tier === "free") return "Free · Provider limits apply";
  if (m.tier === "variable") return "Variable pricing · Check provider rates";
  return `${priceLabel(m.input)} in / ${priceLabel(m.output)} out per 1M tokens${m.perRequest ? ` + ${priceLabel(m.perRequest)}/request` : ""}`;
}
