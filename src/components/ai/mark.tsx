/* eslint-disable @next/next/no-img-element */
import type { StaticImageData } from "next/image";
import { Box, PenLine } from "lucide-react";
import openrouter from "@lobehub/icons-static-svg/icons/openrouter.svg";
import ollama from "@lobehub/icons-static-svg/icons/ollama.svg";
import openai from "@lobehub/icons-static-svg/icons/openai.svg";
import claude from "@lobehub/icons-static-svg/icons/claude.svg";
import deepseek from "@lobehub/icons-static-svg/icons/deepseek.svg";
import gemini from "@lobehub/icons-static-svg/icons/gemini.svg";
import meta from "@lobehub/icons-static-svg/icons/meta.svg";
import qwen from "@lobehub/icons-static-svg/icons/qwen.svg";
import zai from "@lobehub/icons-static-svg/icons/zai.svg";
import kimi from "@lobehub/icons-static-svg/icons/kimi.svg";
import xai from "@lobehub/icons-static-svg/icons/xai.svg";
import nvidia from "@lobehub/icons-static-svg/icons/nvidia.svg";
import mistral from "@lobehub/icons-static-svg/icons/mistral.svg";
import minimax from "@lobehub/icons-static-svg/icons/minimax.svg";
import tencent from "@lobehub/icons-static-svg/icons/tencent.svg";
import cohere from "@lobehub/icons-static-svg/icons/cohere.svg";
import liquid from "@lobehub/icons-static-svg/icons/liquid.svg";
import microsoft from "@lobehub/icons-static-svg/icons/microsoft.svg";
import amazon from "@lobehub/icons-static-svg/icons/aws.svg";
import upstage from "@lobehub/icons-static-svg/icons/upstage.svg";
import perplexity from "@lobehub/icons-static-svg/icons/perplexity.svg";

// Monochrome marks from Lobe Icons, bundled locally. No third-party browser requests.
const marks: Record<string, StaticImageData | string> = {
  openrouter, ollama, device: ollama, openai, anthropic: claude, deepseek, google: gemini,
  meta, "meta-llama": meta, qwen, "z-ai": zai, moonshotai: kimi, "x-ai": xai, nvidia, mistralai: mistral,
  minimax, tencent, cohere, liquid, microsoft, amazon, upstage, perplexity,
};

export function ModelMark({ owner, size = 23 }: { owner: string; size?: number }) {
  const icon = marks[owner];
  if (owner === "manual") return <PenLine size={size} aria-hidden="true" />;
  const src = typeof icon === "string" ? icon : icon?.src;
  if (!src) return <Box size={size} strokeWidth={1.55} aria-hidden="true" />;
  return <img className="model-mark" src={src} alt="" width={size} height={size} aria-hidden="true" />;
}
