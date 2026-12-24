"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, LoaderCircle } from "lucide-react";
import { LivePage } from "@/components/publication/live-preview";
import { freshSlot } from "@/lib/artwork";
import { getJSON, messageOf } from "@/lib/artwork-client";
import { PAGE_ROLES, templateById } from "@/lib/brand";
import type { AssetView, PublicationView } from "@/lib/types";
import { ArtSelect } from "./ui";

type Props = {
  asset: AssetView;
  assets: AssetView[];
  onBack: () => void;
  locked: boolean;
  setLocked: (locked: boolean) => void;
};

export function Placement({ asset, assets, onBack, locked, setLocked }: Props) {
  const router = useRouter();
  const [publications, setPublications] = useState<PublicationView[]>();
  const [issue, setIssue] = useState(0);
  const [location, setLocation] = useState("");
  const [fit, setFit] = useState(freshSlot(asset).fit);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    Promise.all([
      getJSON<{ publications: PublicationView[] }>("/api/publications"),
      getJSON<{ brand: { logoAssetId: number | null } }>("/api/settings"),
    ]).then(([content, settings]) => {
      if (!live) return;
      setPublications(content.publications);
      setLogoUrl(settings.brand.logoAssetId ? `/api/assets/${settings.brand.logoAssetId}` : null);
    }).catch((e) => { if (live) setError(messageOf(e)); });
    return () => { live = false; };
  }, []);

  const pub = publications?.[issue];
  const locations = pub?.pages.flatMap((p, i) => templateById(p.templateId).slots.map((slot) => ({
    key: `${p.id}:${slot.id}`, index: i, slot: slot.id, page: p,
    label: `${String(i + 1).padStart(2, "0")} ${PAGE_ROLES.find((r) => r.role === p.role)?.label} · ${slot.label}`,
  }))) ?? [];
  const target = locations.find((loc) => loc.key === location) ?? locations[0];
  const previous = target?.page.images[target.slot]?.assetId;
  const images = target && { ...target.page.images, [target.slot]: { ...freshSlot(asset), fit } };
  const proof = pub && target && { ...pub, pages: pub.pages.map((p) => p.id === target.page.id ? { ...p, images } : p) };
  const ids = new Set(proof?.pages.flatMap((p) => templateById(p.templateId).slots.map((s) => p.images[s.id]?.assetId).filter(Boolean)));

  async function place() {
    if (!pub || !target || locked) return;
    setLocked(true); setError("");
    try {
      const latest = await getJSON<{ publication: PublicationView }>(`/api/publications/${pub.id}`);
      if (latest.publication.updatedAt !== pub.updatedAt || latest.publication.pages[target.index]?.id !== target.page.id) {
        setPublications((rows) => rows?.map((item) => item.id === pub.id ? latest.publication : item));
        throw new Error("This issue changed while the proof was open. Review the updated preview before placing.");
      }
      await getJSON(`/api/pages/${target.page.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ images }),
      });
      router.push(`/publications/${pub.id}?imagePage=${target.page.id}`);
    } catch (e) { setError(messageOf(e)); setLocked(false); }
  }

  return <div className="art-split art-place">
    <div className="art-place-stage">
      {proof && target ? <LivePage pub={proof} index={target.index} format={proof.format} logoUrl={logoUrl}
        assetKinds={Object.fromEntries(assets.map((a) => [a.id, a.kind]))} maxWidth={468} maxHeight={580} /> :
        <div className="art-hint">{!publications && !error ? "Loading publications…" : "No page selected"}</div>}
    </div>
    <div className="art-side">
      <button type="button" className="art-link" onClick={onBack} disabled={locked}><ArrowLeft size={15}/> Artwork details</button>
      <h2 className="display">Use in publication</h2>
      <p className="art-copy">{asset.name}</p>
      {pub && target && <>
        <ArtSelect label="Publication" value={String(issue)} disabled={locked} onChange={(v) => { setIssue(Number(v)); setLocation(""); setError(""); }}>
          {publications?.map((p, i) => <option value={i} key={p.id}>{p.title}</option>)}
        </ArtSelect>
        <ArtSelect label="Page and image area" value={target.key} disabled={locked} onChange={(v) => { setLocation(v); setError(""); }}>
          {locations.map((loc) => <option value={loc.key} key={loc.key}>{loc.label}</option>)}
        </ArtSelect>
        <div className="art-segment" role="group" aria-label="Image placement">
          <button type="button" aria-pressed={fit === "contain"} disabled={locked} onClick={() => setFit("contain")}>Fit whole image</button>
          <button type="button" aria-pressed={fit === "cover"} disabled={locked} onClick={() => setFit("cover")}>Fill frame</button>
        </div>
        <p className="art-hint">
          {previous || (target.slot === "figure" && target.page.content.diagram) ? "This replaces the current image and its crop on this page only. " : "This places the artwork on the selected page only. "}
          {pub.status !== "draft" && <strong>The publication will return to Draft for review.</strong>}
        </p>
        {ids.size > 6 && <p className="art-error">This issue already uses six images. Replace an existing one instead.</p>}
        <button disabled={locked || ids.size > 6} className="art-button red" onClick={place}>{locked ? <><LoaderCircle className="animate-spin" /> Placing…</> : <>Place & open editor <ArrowRight /></>}</button>
      </>}
      {publications?.length === 0 && <p className="art-hint">There are no publications yet. Start a story with this illustration as the cover.</p>}
      {!locked && <Link href={`/new?cover=${asset.id}`} className="art-link">Start a story with this cover <ArrowRight size={15} /></Link>}
      {error && <p className="art-error" role="alert">{error}</p>}
    </div>
  </div>;
}
