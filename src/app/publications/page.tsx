/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, Download, PenTool } from "lucide-react";
import { useEffect, useState } from "react";
import type { AssetView, PublicationView } from "@/lib/types";
import { LivePage } from "@/components/publication/live-preview";
import { LibraryDownload } from "@/components/artwork/offline-set";
import { useStudio } from "@/lib/use-studio";
import { seriesBySlug } from "@/lib/brand";
import { previewUrl } from "@/lib/artwork";
import { getJSON, messageOf } from "@/lib/artwork-client";
import "./archive.css";

const STATUS_LABEL = { draft: "Draft", in_review: "In review", approved: "Approved" };

function LibraryShelf({ assets, count }: { assets: AssetView[]; count: number }) {
  const choices = assets.filter((a) => a.kind !== "logo");
  // Pinned items come first, followed by the most recent imports and studio art.
  const picks = choices.sort((a, b) => Number(b.saved) - Number(a.saved)).slice(0, count);
  return (
    <section className="archive-shelf" aria-label="Artwork Library highlights">
      <div className="archive-heading">
        <h2 className="display"><Link href="/artwork">Artwork Library<span>.</span></Link></h2>
        <div className="archive-shelf-actions">
          <Link className="art-button" href="/artwork?tool=ink"><PenTool />Photo to ink</Link>
          <LibraryDownload items={assets} all compact />
          <Link className="art-button red" href="/artwork">View all {assets.length || ""} <ArrowRight /></Link>
        </div>
      </div>
      <div className="archive-picks">
        {picks.map((a) => (
          <Link className="art-preview" key={a.id} href={`/artwork?view=${a.id}`} prefetch={false}>
            <div className={`art-mount ${a.kind === "illustration" ? "art-print" : ""}`}>
              <img src={previewUrl(a)} width={a.width} height={a.height} alt="" />
            </div>
            <div className="art-caption"><h3>{a.name}</h3><ArrowUpRight size={16}/></div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function PublicationsPage() {
  const [pubs, setPubs] = useState<PublicationView[] | null>(null);
  const [error, setError] = useState("");
  const studio = useStudio();

  useEffect(() => {
    let active = true;
    async function open() {
      const list = await getJSON<{ publications: PublicationView[] }>("/api/publications");
      if (!active) return;
      if (list.publications.length) return setPubs(list.publications);
      const demo = await getJSON<{ publication: PublicationView }>("/api/seed", { method: "POST" });
      if (active) setPubs([demo.publication]);
    }
    open().catch((e) => { if (active) setError(messageOf(e)); });
    return () => { active = false; };
  }, []);

  const single = !pubs || pubs.length === 1;
  return (
    <div className="art-page">
      <div className={`art-wrap archive-body ${single ? "archive-single" : ""}`}>
        <section aria-label="Publications">
          <div className="archive-heading">
            <h1 className="display">The Issue Archive<span>.</span></h1>
          </div>
          {(error || studio.error) && <div className="art-error" role="alert">{error || studio.error}</div>}
          {!pubs && !error && <div className="art-hint" role="status">Opening issues…</div>}
          <div className="archive-issues">
            {pubs?.map((p) => (
              <article key={p.id} className="archive-issue">
                <Link className="archive-cover" href={`/publications/${p.id}`} aria-label={`Edit ${p.title}`}>
                  {studio.loaded && <LivePage pub={p} index={0} format="instagram" logoUrl={studio.logoUrl} assetKinds={studio.assetKinds} maxWidth={365} />}
                </Link>
                <div className="archive-meta">
                  <span>{seriesBySlug(p.series).name} · <span className="whitespace-nowrap">Issue {String(p.issueNumber).padStart(2, "0")}</span></span>
                  <span className="archive-status" data-status={p.status}>{STATUS_LABEL[p.status]}</span>
                </div>
                <h2 className="display"><Link href={`/publications/${p.id}`}>{p.title}</Link></h2>
                {p.subtitle && <p>{p.subtitle}</p>}
                <div className="archive-controls">
                  <Link className="art-button ink" href={`/publications/${p.id}`}>Open editor <ArrowRight /></Link>
                  <Link className="art-button" href={`/publications/${p.id}/export`}><Download /> Export</Link>
                </div>
              </article>
            ))}
          </div>
        </section>
        <LibraryShelf assets={studio.assets} count={single ? 9 : 4} />
      </div>
    </div>
  );
}
