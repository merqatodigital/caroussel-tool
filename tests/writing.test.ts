import assert from "node:assert/strict";
import test from "node:test";
import { parseCatalogue, WritingError } from "../src/lib/ai/models";
import { checkOllamaModel, createOllamaModel, ollamaCatalogue, ollamaOrigin } from "../src/lib/ai/ollama";
import { copyBrief, readSuggestion } from "../src/lib/ai/assist";
import { generateStory } from "../src/lib/ai/agent";

// Run with: npx tsx --test tests/writing.test.ts. Network and credentials are not needed.
test("classifies real text costs, dynamic pricing and fees instead of guessing by model name", () => {
  const models = parseCatalogue({ data: [
    { id: "studio/a", pricing: { prompt: "0", completion: "0" } },
    { id: "studio/b", pricing: { prompt: "0.000004", completion: "0.000008" } },
    { id: "studio/c:free", pricing: { prompt: 0, completion: 0, request: "0.05" } },
    { id: "studio/d", pricing: { prompt: "-1", completion: "-1" } },
    { id: "studio/e", pricing: { prompt: 0 } },
    { id: "studio/f", pricing: { prompt: 0, completion: 0, overrides: [{ prompt: 0.01 }] } },
    { id: "studio/g", pricing: { prompt: 0, completion: 0, internal_reasoning: 0.01 } },
    { id: "studio/h", pricing: { prompt: "0.0", completion: "0.0" }, supported_parameters: ["response_format"] },
  ] });
  assert.deepEqual(models.map((m) => m.tier), ["free", "paid", "paid", "variable", "variable", "variable", "variable", "free"]);
  assert.equal(models[1].input, 4);
  assert.equal(models[1].output, 8);
  assert.equal(models[2].perRequest, 0.05);
  assert.equal(models[7].json, true);
  assert.equal(models[7].temperature, false);
});

test("excludes non-writers and duplicate IDs from the catalogue", () => {
  const rows = parseCatalogue({ data: [
    { id: "test/chat", architecture: { input_modalities: ["text", "image"], output_modalities: ["text"] } },
    { id: "test/chat" }, { id: "test/audio", architecture: { input_modalities: ["audio"] } },
    { id: "test/image", architecture: { output_modalities: ["image"] } },
    { id: "test/embedding", endpoints: ["/api/v1/embeddings"] },
  ] });
  assert.deepEqual(rows.map((m) => m.id), ["test/chat"]);
  assert.throws(() => parseCatalogue({ data: null }), WritingError);
});

test("machine addresses must be local and cannot contain secrets or URL paths", () => {
  assert.equal(ollamaOrigin("http://localhost:11434/v1"), "http://localhost:11434");
  assert.equal(ollamaOrigin("http://[::1]:11434"), "http://[::1]:11434");
  for (const invalid of ["https://ollama.com", "https://example.com", "http://localhost:11434/?key=value", "http://user@localhost:11434", "http://127.0.0.1:11434/other"]) {
    assert.throws(() => ollamaOrigin(invalid), WritingError);
  }
});

test("Ollama sync does not generate, send credentials, or accept remote tags", async (t) => {
  const calls: string[] = [];
  const origin = ollamaOrigin("http://127.0.0.1:11434");
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(new Headers(init.headers).has("authorization"), false);
    assert.equal(init.credentials, "omit");
    calls.push(url);
    if (url.endsWith("/api/tags")) return Response.json({ models: [
      { name: "local:7b" }, { model: "other:cloud" }, { name: "embed-test:latest" }, { model: "routed", remote_host: "https://example.com" },
    ] });
    const body = JSON.parse(String(init.body));
    if (url.endsWith("/api/show")) {
      return Response.json(body.model === "routed" ? { remote_model: "cloud" } : { capabilities: ["completion"] });
    }
    assert.equal(url, `${origin}/api/chat`);
    assert.equal(body.model, "local:7b");
    assert.equal(body.stream, false);
    assert.equal(body.format, "json");
    return Response.json({ message: { content: "{\"text\":\"A local draft\"}" } });
  });
  const catalogue = await ollamaCatalogue(origin);
  assert.deepEqual(catalogue.models.map((m) => m.id), ["local:7b"]);
  await checkOllamaModel(origin, "local:7b");
  await assert.rejects(checkOllamaModel(origin, "routed"), WritingError);
  assert.ok(!calls.some((path) => path.endsWith("chat")));
  const answer = await createOllamaModel(origin, "local:7b").complete({ user: "A sample", system: "Edit", json: true });
  assert.equal(JSON.parse(answer).text, "A local draft");
  assert.equal(calls.filter((s) => s.endsWith("chat")).length, 1);
});

test("a pull quote has to be present in the source", () => {
  const input = copyBrief({ task: "pullQuote", article: "The property should control the guest record." });
  assert.throws(() => readSuggestion('{"text":"Bookings doubled."}', input), WritingError);
  assert.equal(readSuggestion(JSON.stringify({ text: input.article }), input).text, input.article);
});

test("a non-AI or incomplete answer still produces a reviewable four-page draft", async () => {
  const brief = { series: "field-notes", brief: "The reception desk uses several separate calendars." };
  for (const writer of [null, { name: "fixture", complete: async () => '{"pages":[]}' }]) {
    const { draft, mode } = await generateStory(brief, writer);
    assert.equal(mode, "draft");
    assert.deepEqual(draft.pages.map((p) => p.role), ["cover", "problem", "work", "outlook"]);
  }
});
