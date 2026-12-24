"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, RefreshCw, Search, X } from "lucide-react";
import { contextLabel, isLocal, priceLabel, type ModelProvider, type WritingModel } from "@/lib/ai/models";
import { ModelMark } from "./mark";
import { Light } from "./status";
import type { ListState } from "./context";

const PER_PAGE = 7;
type Filter = "All" | "Free" | "Paid";
type Column = "name" | "context" | "input" | "output" | "size";
type Sort = { column: Column; direction: 1 | -1 };

// The first page is a cross-section of publishers, not a hardcoded list of
// model IDs or prices. Preserve provider order within each group.
function studioOrder(models: WritingModel[], selected: string) {
  const picked = new Set<WritingModel>();
  function add(m?: WritingModel) { if (m) picked.add(m); }
  add(models.find((m) => m.id === selected));
  add(models.find((m) => m.id === "openrouter/free"));
  for (const [owner, tier] of [["anthropic", "paid"], ["google", "free"], ["openai", "paid"], ["deepseek", "paid"], ["nvidia", "free"], ["qwen", "paid"], ["meta-llama", "paid"], ["mistralai", "paid"]]) {
    add(models.find((m) => m.owner === owner && m.json && m.tier === tier));
  }
  for (const m of models) picked.add(m);
  return Array.from(picked);
}

function compare(a: WritingModel, b: WritingModel, sort: Sort) {
  if (sort.column === "name") return sort.direction * a.name.localeCompare(b.name);
  const x = a[sort.column], y = b[sort.column];
  if (x == null || y == null) return x == null ? y == null ? 0 : 1 : -1;
  return sort.direction * (x - y);
}

function timeOf(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function ModelList({ provider, state, selected, initial, select, refresh, locked }: {
  provider: ModelProvider; state: ListState; selected: string; initial: string;
  select: (item: WritingModel) => void; refresh: () => void; locked: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<Sort>();
  const local = isLocal(provider);
  const open = provider === "openrouter";
  const { loading, data, error } = state;
  const models = useMemo(() => studioOrder(data?.models ?? [], initial), [data, initial]);
  const free = models.filter((m) => m.tier === "free").length;
  const counts = { All: models.length, Free: free, Paid: models.length - free };
  const results = useMemo(() => {
    const terms = search.toLowerCase().trim().split(/\s+/);
    const list = models.filter((m) => {
      if (filter === "Free" && m.tier !== "free") return false;
      if (filter === "Paid" && m.tier === "free") return false;
      const identifiers = `${m.name} ${m.id} ${m.owner}`.toLowerCase();
      return terms.every((word) => identifiers.includes(word));
    });
    if (sort) list.sort((a, b) => compare(a, b, sort));
    return list;
  }, [filter, search, sort, models]);
  const pages = Math.ceil(results.length / PER_PAGE);
  const current = Math.max(0, Math.min(page, pages - 1));
  const start = current * PER_PAGE;
  const shown = results.slice(start, start + PER_PAGE);
  const lost = data && !data.cached && selected && !models.some((m) => m.id === selected);
  const waiting = loading || (!error && !data);
  const problem = error || data?.warning;

  function heading(column: Column, label: string) {
    const order = sort?.column === column ? sort.direction : 0;
    const Icon = order === 1 ? ArrowUp : order === -1 ? ArrowDown : ArrowUpDown;
    return <button type="button" onClick={() => {
      setPage(0);
      setSort(order === -1 ? undefined : { column, direction: order === 1 ? -1 : 1 });
    }} aria-label={`Sort by ${label.toLowerCase()}`} title={`Sort by ${label.toLowerCase()}`} className={`writer-sort sort-${column}`} data-sorted={!!order}>
      {label}{(column === "input" || column === "output") && <small> / 1M</small>}
      {open && column === "name" && <small className="price-legend"> · USD / 1M tokens</small>}
      <Icon size={12} aria-hidden="true" />
    </button>;
  }

  return <section className="writer-browser" aria-label="Available writing models" aria-busy={waiting}>
    <div className="writer-block-heading">
      <h2 className="display">{local ? "Installed models" : "Model catalogue"}</h2>
      <div className="writer-refresh">
        {waiting ? <Light status="checking" label="Syncing…"/> : data?.cached ?
          <Light status="unavailable" label="Cached list" /> : problem ? <Light status="unavailable" label="Sync failed" /> : data &&
          <Light status="synced" label={`List synced ${timeOf(data.checkedAt)}`} title={`Catalogue synced · ${new Date(data.checkedAt).toLocaleString()}. This checks the list, not a writing request.`}/>}
        <button className="art-button" type="button" disabled={locked || waiting} onClick={refresh}><RefreshCw size={15} className={waiting ? "animate-spin" : ""} />Refresh models</button>
      </div>
    </div>
    {problem && <div role="alert" className="writer-warning">{problem} {data?.cached && <span>Showing the last list from {new Date(data.checkedAt).toLocaleString()}. Refresh before connecting.</span>}</div>}
    {lost && !problem && <div className="writer-warning" role="alert">“{selected}” is no longer listed. Choose a replacement; it won’t be switched automatically.</div>}
    <div className="writer-tools">
      {open ? <div className="writer-tabs" role="group" aria-label="Pricing filter">
        {(["All", "Free", "Paid"] as const).map((f) => <button key={f} type="button" aria-label={`${f} models`} aria-pressed={filter === f} onClick={() => { setFilter(f); setPage(0); }}>
          {f}<span>{data ? counts[f] : "–"}</span>
        </button>)}
      </div> : <div className="writer-count">{models.length} {local ? "installed" : "available"} {models.length === 1 ? "model" : "models"}</div>}
      <div className="writer-search"><Search size={17} aria-hidden="true" />
        <input type="text" placeholder="Search models…" aria-label="Search models" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        {search && <button type="button" aria-label="Clear search" onClick={() => { setSearch(""); setPage(0); }}><X size={15}/></button>}
      </div>
    </div>
    {!!models.length && <div className={`writer-row writer-columns${local ? " on-machine" : ""}${!open && !local ? " generic" : ""}`}>
      {heading("name", "Model")}
      {local ? <><span className="sort-context">Parameters</span>{heading("size", "Disk size")}</> : heading("context", "Context")}
      {open && <>{heading("input", "Input")}{heading("output", "Output")}</>}
    </div>}
    {shown.length > 0 ? <div className="writer-choices" role="radiogroup" aria-label="Writing model">
      {shown.map((item) => {
        const usd = item.tier === "paid" || item.tier === "free";
        return <label key={item.id} className={`writer-row writer-choice${local ? " on-machine" : ""}${!open && !local ? " generic" : ""}`} data-selected={item.id === selected}>
          <input type="radio" name="editorial-writer" value={item.id} checked={item.id === selected} onChange={() => select(item)} disabled={locked || waiting} aria-label={item.name} />
          <div className="writer-model-cell">
            <ModelMark owner={item.owner} size={24} />
            <div>
              <strong title={item.name}>{item.name.replace(/^[^:]+:\s+/, "")}</strong>
              <span title={item.id}>{local ? `${item.parameters || "Local"} · Installed locally` : item.id}</span>
            </div>
          </div>
          {local ? <><span className="model-context">{item.parameters || "—"}</span><span className="model-amount">{item.size ? `${(item.size / 1e9).toFixed(2)} GB` : "—"}</span></> :
            <span className="model-context" title={item.context ? `${item.context.toLocaleString()} tokens` : "Context size not listed"}>{contextLabel(item.context)}</span>}
          {open && (item.tier === "free" ? <span className="writer-cost-wide"><span className="free-tag">Free</span></span> :
            usd ? <><span className="model-amount">{priceLabel(item.input)}</span><span className="model-amount">{priceLabel(item.output)}{item.perRequest ? " +" : ""}</span></> :
              <span className="writer-cost-wide rate-varies">Variable</span>)}
        </label>;
      })}
    </div> : <div className="writer-empty">
      {waiting ? <p>Fetching the latest models…</p> : models.length ? <><h3 className="display">No matches</h3>
        <p>Try another name, provider or price filter.</p><button className="art-link" onClick={() => { setSearch(""); setFilter("All"); setPage(0); }}>Clear filters</button></> :
        <><h3 className="display">{problem ? "List unavailable" : "No local writing models"}</h3>
          <p>{local ? "Start Ollama and install a chat model on the selected machine, then refresh." : "Check the provider connection, then refresh the model list."}</p>
          <button type="button" className="art-link" onClick={refresh}>Try again</button></>}
    </div>}
    {!!results.length && <div className="writer-paging">
      <span aria-live="polite">{start + 1}–{start + shown.length} of {results.length} {results.length === 1 ? "model" : "models"}</span>
      {pages > 1 && <div>
        <button type="button" aria-label="Previous models" disabled={current === 0} onClick={() => setPage(current - 1)}><ChevronLeft size={17}/></button>
        <span>Page {current + 1} of {pages}</span>
        <button type="button" aria-label="Next models" disabled={current + 1 === pages} onClick={() => setPage(current + 1)}><ChevronRight size={17}/></button>
      </div>}
    </div>}
    {open && <p className="writer-footnote">Base prices in USD per 1M tokens. Variable rates depend on routing. Free models have usage limits.</p>}
  </section>;
}
