"use client";

import { useEffect, useRef, useState, type PointerEvent as CanvasPointer } from "react";
import { Check, Download, ImagePlus, LoaderCircle, RotateCcw, Undo2 } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { IMAGE_TYPES, imageUrl } from "@/lib/artwork";
import { INK_STYLES, type InkStyle } from "@/lib/ink";
import { addArtwork, fileTitle, messageOf, validateFile, type ImportResult } from "@/lib/artwork-client";
import type { AssetView } from "@/lib/types";
import { ArtDialog, SubjectSelect } from "./ui";
import { useInk } from "./use-ink";
import { useLocalDownloads } from "@/components/local-downloads";

type Source = { file: string | File; name: string; credit: string; subject: string };
const SAMPLE: Source = {
  file: "/plates/el-nido.jpg", name: "El Nido", subject: "Palawan", credit: "Photo: Nothing Ahead / Pexels",
};
const fromLibrary = (asset: AssetView): Source => ({ file: imageUrl(asset), name: asset.name, subject: asset.subject, credit: asset.credit });

type Point = { x: number; y: number };
type Stroke = { width: number; points: Point[] };

function drawPrint(canvas: HTMLCanvasElement, layer: HTMLCanvasElement, spot: string, strokes: Stroke[]) {
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = BRAND.paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.fillStyle = ctx.strokeStyle = spot;
  for (const { width, points } of strokes) {
    ctx.beginPath();
    const first = points[0];
    if (points.length === 1) {
      ctx.arc(first.x, first.y, width / 2, 0, 2 * Math.PI);
      ctx.fill();
    } else {
      ctx.lineWidth = width;
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();
    }
  }
  // The black separation sits on top of the spot colour, as on a printed page.
  ctx.drawImage(layer, 0, 0);
}

function encodePrint(layer: HTMLCanvasElement, color: string, strokes: Stroke[]) {
  // Never encode the source-comparison view, even if that tab is open.
  const page = document.createElement("canvas");
  page.width = layer.width;
  page.height = layer.height;
  drawPrint(page, layer, color, strokes);
  return new Promise<Blob>((resolve, reject) => page.toBlob((blob) => {
    if (blob) resolve(blob); else reject(new Error("Couldn't create a PNG from this image."));
  }, "image/png"));
}

export function InkPress({ asset, assets, onClose, onSave }: {
  asset?: AssetView; assets: AssetView[]; onClose: () => void; onSave: (result: ImportResult) => void;
}) {
  const [source, setSource] = useState<Source>(() => asset ? fromLibrary(asset) : SAMPLE);
  const [title, setTitle] = useState(`${source.name} in ink`.slice(0, 160));
  const [credit, setCredit] = useState(source.credit);
  const [subject, setSubject] = useState(source.subject);
  const [style, setStyle] = useState<InkStyle>("engraving");
  const [weight, setWeight] = useState(40);
  const [taper, setTaper] = useState(true);
  const [spot, setSpot] = useState<"crimson" | "ochre">("crimson");
  const [pencil, setPencil] = useState(14);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [compare, setCompare] = useState(false);
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);
  const proof = useRef<HTMLCanvasElement>(null);
  const sketching = useRef<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const { layer, original, busy, error } = useInk(source.file, style, weight, taper);
  const downloadFiles = useLocalDownloads();
  const photos = assets.filter((a) => a.kind === "photo");

  useEffect(() => {
    const canvas = proof.current;
    if (!canvas || !original) return;
    if (compare) canvas.getContext("2d")!.drawImage(original, 0, 0);
    else if (layer) drawPrint(canvas, layer, BRAND[spot], strokes);
  }, [strokes, layer, compare, original, spot]);

  function changeSource(v: Source) {
    setSource(v); setCredit(v.credit); setSubject(v.subject); setCompare(false); setStrokes([]);
    setTitle(`${v.name} in ink`.slice(0, 160)); setFailure(""); sketching.current = null;
  }
  function receive(file?: File) {
    if (!file || saving) return;
    const problem = validateFile(file);
    if (problem) { setFailure(problem); return; }
    changeSource({ file, name: fileTitle(file) || "Photograph", credit: "", subject: "" });
  }
  function pencilPoint(e: CanvasPointer<HTMLCanvasElement>): Point {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * e.currentTarget.width / rect.width,
      y: (e.clientY - rect.top) * e.currentTarget.height / rect.height };
  }
  function start(e: CanvasPointer<HTMLCanvasElement>) {
    if (!layer || busy || compare || !e.isPrimary || e.button !== 0 || saving) return;
    const point = pencilPoint(e);
    sketching.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const width = pencil * Math.max(layer.width, layer.height) / 1000;
    setStrokes((prev) => [...prev, { width, points: [point] }]);
  }
  function move(e: CanvasPointer<HTMLCanvasElement>) {
    if (e.pointerId !== sketching.current || !e.isPrimary) return;
    const p = pencilPoint(e);
    setStrokes((prev) => {
      const last = prev[prev.length - 1];
      if (!last) return prev;
      return [...prev.slice(0, -1), { width: last.width, points: last.points.concat(p) }];
    });
  }

  async function save(download = false) {
    if (!layer || busy || saving) return;
    setSaving(true); setFailure("");
    try {
      const result = await encodePrint(layer, BRAND[spot], strokes);
      const fileName = `${title.trim().replace(/[^\p{L}\d]+/gu, "-").toLowerCase() || "ink-proof"}.png`;
      if (download) {
        downloadFiles.offer({ name: fileName, blob: result });
      } else {
        const data = await addArtwork(new File([result], fileName, { type: "image/png" }), {
          name: title.trim(), credit, subject, kind: "illustration",
          description: `${INK_STYLES[style]} on MerQato paper${strokes.length ? ` with a ${spot} detail` : ""}. Printed from “${source.name}”.`,
        }, "ink");
        onSave(data);
      }
    } catch (e) { setFailure(messageOf(e)); } finally { setSaving(false); }
  }

  return <ArtDialog label="Photo to ink" className="art-press" onClose={onClose} locked={saving}>
    <div className="art-dialog-head"><h2 className="display">Photo to ink</h2></div>
    <div className="art-press-layout">
      <section className="art-press-desk" onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); receive(e.dataTransfer.files[0]); }}>
        <div className="art-source-bar">
          <button type="button" className="art-button ink" disabled={saving} onClick={() => input.current?.click()}><ImagePlus /> Choose photo</button>
          <input ref={input} type="file" accept={IMAGE_TYPES} hidden aria-label="Select a source photo" onChange={(e) => { receive(e.target.files?.[0]); e.target.value = ""; }} />
          {photos.length > 0 && <select className="art-source-choice" value="" aria-label="Select a library photograph" disabled={saving} onChange={(e) => {
            const next = photos.find((p) => p.id === Number(e.target.value));
            if (next) changeSource(fromLibrary(next));
          }}><option disabled value="">From library</option>{photos.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}
          <div className="art-segment" role="group" aria-label="Compare image">
            <button type="button" aria-pressed={compare} onClick={() => setCompare(true)}>Original</button>
            <button type="button" aria-pressed={!compare} onClick={() => setCompare(false)}>Ink proof</button>
          </div>
        </div>
        <div className="art-canvas-space">
          {error ? <div role="alert" className="art-error">{error}</div> : original && <canvas
            aria-label={compare ? "Original photograph" : "Draw a spot colour on the ink proof"}
            ref={proof} width={original.width} height={original.height} data-editable={!compare && !busy}
            onPointerDown={start} onPointerMove={move} onLostPointerCapture={() => { sketching.current = null; }}
            onPointerUp={() => { sketching.current = null; }} onPointerCancel={() => { sketching.current = null; }}
          />}
          {busy && <span role="status" className="art-processing"><LoaderCircle size={16} className="animate-spin"/> Printing…</span>}
        </div>
        <div className="art-proof-meta">
          {source === SAMPLE ? <a href="https://www.pexels.com/photo/scenic-view-of-el-nido-limestone-cliffs-35649530/" target="_blank" rel="noreferrer">Sample · Nothing Ahead / Pexels</a> :
            <button type="button" className="art-link" onClick={() => changeSource(SAMPLE)} disabled={saving}>Try the sample photo</button>}
          {original && <span>PNG · {original.width} × {original.height} px</span>}
        </div>
        <p className="art-hint">Processed on your device. Only the finished print is added to the library. Your original stays unchanged.</p>
      </section>
      <fieldset className="art-press-controls" disabled={saving}>
        <div className="art-label"><span>Print style</span>
          <div className="art-segment art-styles" role="group" aria-label="Print style">
            {(Object.keys(INK_STYLES) as InkStyle[]).map((k) => <button key={k} type="button" aria-pressed={style === k} onClick={() => { setStyle(k); setCompare(false); }}>{INK_STYLES[k]}</button>)}
          </div>
        </div>
        <label className="art-label"><span>Ink weight <output>{weight}%</output></span>
          <input aria-label="Ink weight" type="range" min="0" max="100" value={weight} onChange={(e) => { setWeight(Number(e.target.value)); setCompare(false); }} />
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold">
          <input className="h-4 w-4 accent-crimson" type="checkbox" checked={taper} onChange={(e) => { setTaper(e.target.checked); setCompare(false); }} />
          Fade edges into paper
        </label>
        <div className="art-spot-tools">
          <div className="art-label"><span>Spot colour <small>Optional</small></span></div>
          <div className="art-spot-row">
            {(["crimson", "ochre"] as const).map((c) => <button key={c} type="button" className="art-ink-sample" aria-pressed={spot === c} onClick={() => { setSpot(c); setCompare(false); }}>
              <i style={{ backgroundColor: BRAND[c] }}>{spot === c && <Check size={13} />}</i>{c}
            </button>)}
            <button type="button" aria-label="Undo last stroke" className="art-icon" title="Undo" disabled={!strokes.length} onClick={() => { setStrokes(strokes.slice(0, -1)); setCompare(false); }}><Undo2 /></button>
            <button type="button" aria-label="Clear all strokes" className="art-icon" title="Clear" disabled={!strokes.length} onClick={() => { setStrokes([]); setCompare(false); }}><RotateCcw /></button>
          </div>
          <label className="art-label art-brush"><span>Pencil width <output>{pencil}</output></span>
            <input aria-label="Pencil width" type="range" min="2" max="65" value={pencil} onChange={(e) => setPencil(Number(e.target.value))} />
          </label>
          <p className="art-hint">Draw directly on the ink proof to pick out a single detail.</p>
        </div>
        <label className="art-label"><span>Title</span><input value={title} maxLength={160} className="art-field" onChange={(e) => setTitle(e.target.value)} /></label>
        <SubjectSelect value={subject} onChange={setSubject} />
        {source !== SAMPLE && <label className="art-label"><span>Photo credit <small>Optional</small></span><input value={credit} maxLength={160} placeholder="Photographer or source" className="art-field" onChange={(e) => setCredit(e.target.value)} /></label>}
        {failure && <div role="alert" className="art-error">{failure}</div>}
        <div className="art-press-footer">
          <button type="button" className="art-button red" disabled={!title.trim() || !layer || busy || Boolean(error)} onClick={() => save()}>{saving ? "Preparing…" : "Save to library"}</button>
          <button type="button" className="art-button" title="Download PNG" aria-label="Download ink proof as PNG" disabled={!layer || busy || Boolean(error)} onClick={() => save(true)}><Download /> PNG</button>
        </div>
      </fieldset>
    </div>
    {downloadFiles.dialog}
  </ArtDialog>;
}
