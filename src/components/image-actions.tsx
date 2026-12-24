"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Copy, Share2 } from "lucide-react";

type ImageProps = { url: string; name: string; mimeType: string; blob?: Blob; label?: string };

async function readImage({ url, blob }: ImageProps) {
  if (blob) return blob;
  const res = await fetch(url);
  if (!res.ok || !res.headers.get("content-type")?.startsWith("image/")) throw new Error("Could not open the image.");
  return res.blob();
}

// The Clipboard API expects PNG on most devices. Only the clipboard copy of
// non-PNG images is converted; original downloads always preserve the bytes.
async function asPng(props: ImageProps) {
  const data = await readImage(props);
  if (data.type === "image/png") return data;
  const image = await createImageBitmap(data);
  try {
    if (image.width * image.height > 20_000_000) throw new Error("Use original for large photos");
    const canvas = document.createElement("canvas");
    canvas.width = image.width; canvas.height = image.height;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((png) => png ? resolve(png) : reject(new Error("No image")), "image/png"));
  } finally { image.close(); }
}

// Prepare a native file only where sharing is available. The share() call
// itself must run synchronously in response to the user's tap.
export function ImageActions(props: ImageProps) {
  const { url, name, mimeType, blob, label = "Open original" } = props;
  const [share, setShare] = useState<{ url: string; file: File }>();
  const [state, setState] = useState<"idle" | "waiting" | "copied" | "manual">("idle");
  useEffect(() => {
    let active = true;
    const test = new File([""], name, { type: mimeType });
    if (navigator.canShare?.({ files: [test] })) {
      readImage({ url, name, mimeType, blob }).then((data) => {
        const file = new File([data], name, { type: mimeType });
        if (active && navigator.canShare?.({ files: [file] })) setShare({ url, file });
      }).catch(() => { /* Opening the inline original remains available. */ });
    }
    return () => { active = false; };
  }, [url, name, mimeType, blob]);
  useEffect(() => {
    if (state !== "copied") return;
    const timer = window.setTimeout(() => setState("idle"), 2800);
    return () => window.clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      setState("waiting");
      if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") throw new Error("Clipboard unavailable");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": asPng(props) })]);
      setState("copied");
    } catch { setState("manual"); }
  }
  return <div className="image-fallback">
    <div className="image-alternatives">
      <a className="art-link" href={url} target="_blank" rel="noopener noreferrer"><ArrowUpRight size={16} /> {label}</a>
      {share?.url === url && <button type="button" className="art-link" onClick={() => {
        navigator.share({ files: [share.file] }).catch((e) => { if (e?.name !== "AbortError") setState("manual"); });
      }}><Share2 size={14} /> Share</button>}
      <button type="button" className="art-link" onClick={copy} disabled={state === "waiting"}>
        {state === "copied" ? <><Check size={14} /> Copied</> : <><Copy size={14} />{state === "waiting" ? "Copying…" : "Copy image"}</>}
      </button>
    </div>
    {state === "manual" && <p className="art-hint" role="status">Copy or share is unavailable here. Right-click or press and hold the image to save a copy.</p>}
  </div>;
}
