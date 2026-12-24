/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, Check, Download, Grid2X2, List, Search, SlidersHorizontal, X } from "lucide-react";
import { SUBJECTS, artworkDownload, dimensions, downloadName, kindLabel, matchesArtwork, previewUrl } from "@/lib/artwork";
import { fileSize } from "@/lib/artwork-client";
import type { AssetView } from "@/lib/types";
import { ArtDialog, ArtSelect, KindSelect, SaveButton } from "./ui";
import { OfflineSet } from "./offline-set";

export type CatalogueProps = {
  assets: AssetView[];
  onSelect: (asset: AssetView, order: number[]) => void;
  onSave?: (asset: AssetView) => Promise<void>;
  chosenId?: number | null;
};

export function Catalogue({ assets, onSelect, onSave, chosenId }: CatalogueProps) {
  const [tab, setTab] = useState("All artwork");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [source, setSource] = useState("");
  const [sort, setSort] = useState("studio");
  const [list, setList] = useState(false);
  const [filters, setFilters] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const active = [kind, source, sort !== "studio"].filter(Boolean).length;
  const changed = Boolean(active || query || tab !== "All artwork");

  useEffect(() => {
    if (!filters) return;
    const outside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setFilters(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); setFilters(false); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [filters]);

  const visible = useMemo(() => {
    const shown = assets.filter((a) =>
      (tab === "All artwork" || (tab === "Saved" ? a.saved : a.subject === tab)) &&
      (!source || a.source === source) && (!kind || a.kind === kind) && matchesArtwork(a, query));
    if (sort === "title") shown.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "recent") shown.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
    if (sort === "largest") shown.sort((a, b) => b.width * b.height - a.width * a.height);
    return shown;
  }, [assets, tab, query, kind, source, sort]);

  function reset() {
    setTab("All artwork"); setQuery(""); setKind(""); setSource(""); setSort("studio"); setFilters(false);
  }

  return (
    <div className="art-catalogue">
      <div className="art-tools">
        <div className="art-tabs" role="group" aria-label="Artwork collections">
          {["All artwork", ...SUBJECTS, "Saved"].map((name) => (
            <button key={name} type="button" className={name === "Saved" ? "saved-tab" : name === "All artwork" ? "all-tab" : "topic-tab"}
              onClick={() => setTab(name)} aria-pressed={tab === name}>
              {name === "Saved" && <Bookmark size={15} fill={tab === name ? "currentColor" : "none"} />}
              {name}{name === "All artwork" && <span>{assets.length}</span>}
            </button>
          ))}
          <select aria-label="Browse by subject" className="art-mobile-subject" value={SUBJECTS.some((s) => s === tab) ? tab : ""}
            onChange={(e) => setTab(e.target.value || "All artwork")}>
            <option value="">Subjects</option>
            {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div className="art-tool-fields">
          <label className="art-search">
            <Search size={17} />
            <input aria-label="Search artwork" type="text" placeholder="Search artwork…" value={query} onChange={(e) => setQuery(e.target.value)} />
            {query && <button type="button" className="art-icon" aria-label="Clear search" onClick={() => setQuery("")}><X /></button>}
          </label>
          <div className="art-filters" ref={menu}>
            <button type="button" ref={trigger} className="art-button art-filter-button" aria-expanded={filters} aria-label="Filters" data-active={Boolean(active)} onClick={() => setFilters(!filters)}>
              <SlidersHorizontal size={16} /><span>Filters{active ? ` (${active})` : ""}</span>
            </button>
            {filters && <section className="art-flyout" aria-label="Filter and sort artwork">
              <KindSelect all value={kind} onChange={setKind} />
              <ArtSelect label="Source" value={source} onChange={setSource}>
                <option value="">All sources</option>
                <option value="studio">Studio collection</option>
                <option value="upload">My uploads</option>
                <option value="ink">Photo to ink</option>
              </ArtSelect>
              <ArtSelect label="Order" value={sort} onChange={setSort}>
                <option value="studio">Curated</option><option value="recent">Recently added</option>
                <option value="title">Title A–Z</option><option value="largest">Largest first</option>
              </ArtSelect>
              <div className="art-actions">
                <button type="button" className="art-link" onClick={reset}>Reset all</button>
                <button type="button" className="art-button ink" onClick={() => setFilters(false)}>Show {visible.length}</button>
              </div>
            </section>}
          </div>
          <div className="art-view" role="group" aria-label="Display options">
            <button type="button" aria-label="Grid view" title="Grid view" className="art-icon" aria-pressed={!list} onClick={() => setList(false)}><Grid2X2 /></button>
            <button type="button" aria-label="List view" title="List view" className="art-icon" aria-pressed={list} onClick={() => setList(true)}><List /></button>
          </div>
        </div>
      </div>
      {(active > 0 || query.trim()) && <div className="art-refinements" aria-live="polite">
        <span>{visible.length} {visible.length === 1 ? "result" : "results"}</span>
        {kind && <button type="button" onClick={() => setKind("")}>{kindLabel(kind)} <X size={13} /></button>}
        {source && <button type="button" onClick={() => setSource("")}>{({ studio: "Studio collection", ink: "Photo to ink", upload: "My uploads" } as Record<string,string>)[source]} <X size={13} /></button>}
        {sort !== "studio" && <button type="button" onClick={() => setSort("studio")}>{sort === "title" ? "Title A–Z" : sort === "largest" ? "Largest first" : "Recently added"} <X size={13} /></button>}
        <button type="button" className="art-link" onClick={reset}>Clear all</button>
      </div>}
      {!visible.length && <div className="art-empty">
        <h2 className="display">{tab === "Saved" && !assets.some(a => a.saved) ? "No saved artwork yet" : "No matches"}</h2>
        <p>{tab === "Saved" && !assets.some(a => a.saved) ? "Bookmark an image to keep it here for your next issue." : "Try a different subject, keyword or file type."}</p>
        {changed && <button className="art-button" type="button" onClick={reset}>Browse all artwork</button>}
      </div>}
      {onSave && visible.length > 0 && tab === "Saved" && <OfflineSet items={visible} saved />}
      <div className={list ? "art-list" : "art-grid"}>
        {visible.map((a, index) => (
          <article key={a.id} className={`art-item ${chosenId === a.id ? "is-chosen" : ""}`}>
            <button type="button" className="art-preview" aria-label={`${onSave ? "View" : "Select"} ${a.name}`} onClick={() => onSelect(a, visible.map((item) => item.id))}>
              <div className={`art-mount ${a.kind === "illustration" || a.kind === "diagram" ? "art-print" : ""}`}>
                <img src={previewUrl(a)} loading={index > 7 ? "lazy" : "eager"} alt={a.name} decoding="async" width={a.width} height={a.height} />
                {chosenId === a.id && <span className="art-selected"><Check size={15} /> Selected</span>}
              </div>
              <div className="art-caption">
                <h3>{a.name}</h3>
                <div><span>{kindLabel(a.kind)}</span><i />{dimensions(a)} px</div>
              </div>
              {list && <><span className="art-list-subject">{a.subject || "Unassigned"}</span><span className="art-list-file">{a.mimeType.split("/")[1].toUpperCase()} · {fileSize(a.sizeBytes)}</span></>}
            </button>
            {onSave && <>
              <SaveButton asset={a} onSave={onSave} />
              <a className="art-icon art-quick-download" title="Download original" aria-label={`Download ${a.name}`}
                href={artworkDownload(a)} download={downloadName(a)}
                onClick={() => { if (window.self !== window.top) onSelect(a, visible.map((item) => item.id)); }}><Download /></a>
            </>}
          </article>
        ))}
      </div>
      {onSave && visible.length > 0 && tab !== "Saved" && <OfflineSet items={visible} saved={false} all={!changed} />}
    </div>
  );
}

export function ArtworkPicker({ assets, chosenId, onSelect, onClose }: CatalogueProps & { onClose: () => void }) {
  return <ArtDialog label="Choose artwork" className="art-picker" onClose={onClose}>
    <div className="art-dialog-head"><h2 className="display">Choose artwork</h2></div>
    <Catalogue assets={assets.filter((a) => a.kind !== "logo")} chosenId={chosenId} onSelect={onSelect} />
  </ArtDialog>;
}
