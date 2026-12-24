"use client";

import { getJSON } from "@/lib/artwork-client";
import type { PublicationView } from "@/lib/types";
import { storyRequest, type BriefInput } from "./agent";
import { assistRequest, readSuggestion, type CopyBrief, type Suggestion } from "./assist";
import { createOllamaModel, ollamaOrigin } from "./ollama";
import { WritingError, type WriterTarget } from "./models";

type Writer = WriterTarget & { origin?: string; status?: string };
function deviceModel(writer: Writer) {
  if (!writer.origin) throw new WritingError("Refresh the installed models and connect Ollama first.");
  return createOllamaModel(ollamaOrigin(writer.origin), writer.model);
}
function target(writer: Writer) {
  if (writer.provider !== "manual" && writer.status !== "synced") throw new WritingError("Sync a writing model first.");
  return { provider: writer.provider, model: writer.model };
}

export async function writeStory(input: BriefInput & { format: string; coverAssetId?: number }, writer: Writer) {
  const selected = target(writer);
  const output = selected.provider === "device" ? await deviceModel(writer).complete(storyRequest(input)) : undefined;
  return getJSON<{ publication: PublicationView; mode: "model" | "draft"; note: string; connectionError?: string }>("/api/publications", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, writer: { ...selected, output } }),
  });
}

export async function askEditor(copy: CopyBrief, writer: Writer): Promise<Suggestion> {
  const selected = target(writer);
  if (selected.provider === "device") {
    const text = await deviceModel(writer).complete(assistRequest(copy));
    return readSuggestion(text, copy);
  }
  const res = await fetch("/api/ai/assist", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ copy, writer: selected }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.suggestion) throw new WritingError(body?.error || "The writing assistant didn’t respond.", res.status);
  return body.suggestion;
}
