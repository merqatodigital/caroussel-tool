"use client";

import { useEffect, useRef, useState } from "react";
import { prepareInk, printInk, type InkInput, type InkRequest, type InkResponse, type InkStyle } from "@/lib/ink";

function localCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Keep the original in the browser. Bound canvas memory on phones, never upscale.
async function openPhoto(url: string) {
  const photo = new Image();
  photo.src = url;
  await photo.decode();
  const { naturalWidth: w, naturalHeight: h } = photo;
  if (!w || !h || w * h > 64_000_000) throw new Error("Photo size not supported");
  const scale = Math.min(1, 2160 / Math.max(w, h), Math.sqrt(3_200_000 / (w * h)));
  const canvas = localCanvas(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// One worker per source, with an in-browser fallback when workers are disabled.
// The cached grayscale separation is reused as the amount of ink changes.
function makePress(original: HTMLCanvasElement, onError: () => void) {
  const { width, height } = original;
  function read(): InkInput {
    return { width, height, pixels: original.getContext("2d")!.getImageData(0, 0, width, height).data };
  }
  let worker: Worker | null = null;
  let sent = false;
  let sequence = 0;
  let film: ReturnType<typeof prepareInk> | undefined;
  let last: { id: number; style: InkStyle; weight: number; taper: boolean; done: (layer: HTMLCanvasElement) => void } | null = null;
  function apply({ id, pixels }: InkResponse) {
    if (!last || id !== last.id) return;
    const layer = localCanvas(width, height);
    layer.getContext("2d")!.putImageData(new ImageData(pixels, width, height), 0, 0);
    last.done(layer);
  }
  function fallback() {
    worker?.terminate();
    worker = null;
    if (!last) return;
    try {
      film ??= prepareInk(read());
      apply({ id: last.id, pixels: printInk(film, last.style, last.weight, last.taper) });
    } catch { onError(); }
  }
  try {
    worker = new Worker(new URL("../../lib/ink-worker.ts", import.meta.url));
    worker.onmessage = (event: MessageEvent<InkResponse>) => apply(event.data);
    worker.onerror = (event) => { event.preventDefault(); fallback(); };
  } catch { worker = null; }

  return {
    run(style: InkStyle, weight: number, taper: boolean, done: (layer: HTMLCanvasElement) => void) {
      const id = ++sequence;
      last = { id, style, weight, taper, done };
      if (!worker) return fallback();
      const request: InkRequest = { id, style, weight, taper };
      if (!sent) { request.original = read(); sent = true; }
      worker.postMessage(request, request.original ? [request.original.pixels.buffer] : []);
    },
    dispose() { last = null; worker?.terminate(); }
  };
}

export function useInk(file: string | File, style: InkStyle, weight: number, taper: boolean) {
  const [sheet, setSheet] = useState<{ file: string | File; original?: HTMLCanvasElement; error?: string }>();
  const [print, setPrint] = useState<{ original: HTMLCanvasElement; layer: HTMLCanvasElement; style: InkStyle; weight: number; taper: boolean }>();
  const press = useRef<ReturnType<typeof makePress> | null>(null);
  const active = sheet?.file === file ? sheet : undefined;
  const original = active?.original;
  const error = active?.error;
  const layer = print?.original === original ? print?.layer : undefined;
  const busy = !error && (!layer || print?.style !== style || print.weight !== weight || print.taper !== taper);

  useEffect(() => {
    let live = true;
    const url = typeof file === "string" ? file : URL.createObjectURL(file);
    openPhoto(url).then((image) => {
      if (!live) return;
      press.current = makePress(image, () => {
        if (live) setSheet({ file, error: "Couldn't process this photo. Try a smaller file." });
      });
      setSheet({ file, original: image });
    }).catch(() => {
      if (live) setSheet({ file, error: "Couldn't open that photo. Try a PNG, JPEG or WebP file under 64 megapixels." });
    });
    return () => {
      live = false; press.current?.dispose(); press.current = null;
      if (typeof file !== "string") URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    if (!original) return;
    let live = true;
    const timer = window.setTimeout(() => {
      press.current?.run(style, weight, taper, (result) => {
        if (live) setPrint({ original, layer: result, style, weight, taper });
      });
    }, 90);
    return () => { live = false; window.clearTimeout(timer); };
  }, [original, style, weight, taper]);
  return { original, layer, busy, error };
}
