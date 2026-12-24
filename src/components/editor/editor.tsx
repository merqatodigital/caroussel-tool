"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { AccentKey, FormatKey, ImageSlotState, PageContent, PageView, PublicationView, PublicationStatus } from "@/lib/types";
import { ACCENTS, FORMATS, PAGE_ROLES, SERIES, TEMPLATES, templateById, DEFAULT_CONTACT } from "@/lib/brand";
import { LivePage } from "@/components/publication/live-preview";
import { ImagesPanel } from "@/components/artwork/image-panel";
import { useStudio } from "@/lib/use-studio";
import { Feather } from "lucide-react";
import { WritingAssistant } from "@/components/ai/assistant";
import { ModelLight } from "@/components/ai/status";
import type { Task, Suggestion } from "@/lib/ai/assist";

type Tab = "words" | "images" | "layout" | "publication";
type SaveState = "idle" | "saving" | "saved" | "error";

const TAB_LABELS: Record<Tab, string> = {
  words: "Words",
  images: "Images",
  layout: "Layout",
  publication: "Publication",
};

export function Editor({ id }: { id: number }) {
  const router = useRouter();
  const studio = useStudio();
  const [pub, setPub] = useState<PublicationView | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [idx, setIdx] = useState(0);
  const [tab, setTab] = useState<Tab>("words");
  const [spread, setSpread] = useState(false);
  const [assist, setAssist] = useState<Task | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const [note, setNote] = useState<string | null>(null);
  const [format, setFormat] = useState<FormatKey>("instagram");

  const pending = useRef<Record<string, { url: string; body: Record<string, unknown> }>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/publications/${id}`, { cache: "no-store", signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error("nf");
        return r.json();
      })
      .then((d) => {
        try {
          const n = sessionStorage.getItem("mq-last-note");
          if (n) { setNote(n); sessionStorage.removeItem("mq-last-note"); }
        } catch { /* The studio can run with browser storage disabled. */ }
        setPub(d.publication);
        setFormat(d.publication.format);
        const imagePage = Number(new URLSearchParams(window.location.search).get("imagePage"));
        const target = (d.publication as PublicationView).pages.findIndex((p) => p.id === imagePage);
        if (target !== -1) { setIdx(target); setTab("images"); }
      })
      .catch(() => { if (!controller.signal.aborted) setNotFound(true); });
    return () => controller.abort();
  }, [id]);

  const queueSave = (key: string, url: string, body: Record<string, unknown>, method = "PATCH") => {
    pending.current[key] = { url, body: { ...(pending.current[key]?.body ?? {}), ...body }, method } as never;
    clearTimeout(timers.current[key]);
    setSave("saving");
    timers.current[key] = setTimeout(async () => {
      const job = pending.current[key] as unknown as { url: string; body: Record<string, unknown>; method: string };
      delete pending.current[key];
      try {
        const r = await fetch(job.url, {
          method: job.method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(job.body),
        });
        setSave(r.ok ? "saved" : "error");
      } catch {
        setSave("error");
      }
    }, 450);
  };

  const page: PageView | undefined = pub?.pages[idx];

  const updatePageLocal = (pageId: number, patch: Partial<PageView>) => {
    setPub((p) => (p ? { ...p, pages: p.pages.map((pg) => (pg.id === pageId ? { ...pg, ...patch } : pg)) } : p));
  };

  const setContent = (patch: Partial<PageContent>) => {
    if (!page) return;
    const content = { ...page.content, ...patch };
    updatePageLocal(page.id, { content });
    setPub((p) => p ? { ...p, status: "draft" } : p);
    queueSave(`page-${page.id}`, `/api/pages/${page.id}`, { content });
  };

  const setImages = (images: Record<string, ImageSlotState>) => {
    if (!page) return;
    updatePageLocal(page.id, { images });
    setPub((current) => current ? { ...current, status: "draft" } : null);
    queueSave(`page-${page.id}`, `/api/pages/${page.id}`, { images });
  };

  const setPageMeta = (patch: { templateId?: string; accent?: AccentKey }) => {
    if (!page) return;
    updatePageLocal(page.id, patch as Partial<PageView>);
    queueSave(`page-${page.id}`, `/api/pages/${page.id}`, patch as Record<string, unknown>);
  };

  const setPubLocal = (patch: Partial<PublicationView>, saveBody?: Record<string, unknown>) => {
    setPub((p) => (p ? { ...p, ...patch, ...(patch.meta ? { status: "draft" as const } : {}) } : p));
    if (saveBody) queueSave("pub", `/api/publications/${id}`, saveBody);
  };

  const applyWriting = (task: Task, next: Suggestion) => {
    if (!pub || !page) return;
    if (task === "social") {
      const meta = { ...pub.meta, socialCaption: next.text, hashtags: next.hashtags.trim() };
      setPubLocal({ meta }, { meta });
      setTab("publication");
    } else {
      if (task === "headline") setContent({ headline: next.text.toUpperCase(), highlight: next.highlight.trim().toUpperCase() });
      else if (task === "body") setContent({ body: next.text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean) });
      else if (task === "pullQuote") setContent({ pullQuote: next.text, pullQuoteBy: undefined });
      else setContent({ [task]: next.text });
      setTab("words");
    }
    setAssist(null);
  };

  const move = async (from: number, to: number) => {
    if (!pub || to < 0 || to >= pub.pages.length) return;
    const order = pub.pages.map((p) => p.id);
    const [moved] = order.splice(from, 1);
    order.splice(to, 0, moved);
    const r = await fetch(`/api/publications/${id}/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order }),
    });
    if (r.ok) {
      const d = await r.json();
      setPub(d.publication);
      setIdx(to);
    }
  };

  const toggleApproval = () => {
    if (!pub) return;
    const next: PublicationStatus = pub.status === "approved" ? "draft" : "approved";
    setPubLocal({ status: next }, { status: next });
  };

  const deletePub = async () => {
    if (!confirm("Delete this publication and its pages? Uploaded artwork stays in the library.")) return;
    await fetch(`/api/publications/${id}`, { method: "DELETE" });
    router.push("/publications");
  };

  if (notFound) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <div className="display text-[48px]">Not found</div>
        <p className="mt-3 text-black/60">This publication does not exist.</p>
        <Link href="/publications" className="btn mt-6">Back to publications</Link>
      </div>
    );
  }
  if (!pub || !page) {
    return <div className="py-32 text-center text-black/50 text-sm">Opening the issue…</div>;
  }

  const tpl = templateById(page.templateId);
  const roleInfo = PAGE_ROLES.find((r) => r.role === page.role)!;
  const series = SERIES.find((s) => s.slug === pub.series) ?? SERIES[0];
  const f = FORMATS[format];
  const approved = pub.status === "approved";

  return (
    <div className="mx-auto max-w-[1680px] px-3 lg:px-6 py-5">
      {assist && <WritingAssistant pub={pub} page={page} firstTask={assist} onApply={applyWriting} onClose={() => setAssist(null)} />}
      {note && (
        <button
          onClick={() => setNote(null)}
          className="mb-4 w-full text-left border border-[#CD7C32] bg-[#E7CCB1]/50 px-4 py-2.5 text-[13px] leading-relaxed"
        >
          <span className="font-semibold">Agent note: </span>
          {note} <span className="text-black/50">(dismiss)</span>
        </button>
      )}

      {/* Top bar */}
      <div className="editor-issue-bar flex flex-wrap items-center gap-4 border-b app-rule pb-4">
        <div className="min-w-0 flex-1">
          <div className="eyebrow">
            {series.name} · Issue {String(pub.issueNumber).padStart(2, "0")}
          </div>
          <input
            className="display w-full bg-transparent text-[30px] leading-none outline-none border-b border-transparent focus:border-[#D6001C] lg:text-[38px]"
            value={pub.title}
            onChange={(e) => setPubLocal({ title: e.target.value.toUpperCase() }, { title: e.target.value })}
            aria-label="Publication title"
          />
        </div>
        <div className="editor-issue-actions flex flex-wrap items-center gap-2 text-[12px]">
          <span className={`px-2 py-1 border ${approved ? "bg-[#151719] text-[#F7F2EA] border-[#151719]" : "border-black/25 text-black/70"}`}>
            {approved ? "Approved" : pub.status === "in_review" ? "In review" : "Draft"}
          </span>
          <span role="status" className={`editor-save-state min-w-[64px] text-black/55 ${save === "error" ? "text-[#D6001C]" : ""}`}>
            {save === "saving" ? "Saving…" : save === "saved" ? "Saved" : save === "error" ? "Not saved" : ""}
          </span>
          <button type="button" className="btn btn-ghost editorial-aid" aria-label="Writing assistant" onClick={() => setAssist(tab === "publication" ? "social" : tab === "images" ? "visualBrief" : "headline")}>
            <Feather size={15} /> Writing assistant <ModelLight />
          </button>
          <button className="btn btn-ghost" onClick={() => setSpread((s) => !s)}>
            {spread ? "Single page" : "Spread view"}
          </button>
          <button className={`btn ${approved ? "btn-ghost" : "btn-crimson"}`} disabled={save === "saving" || save === "error"} onClick={toggleApproval}>
            {approved ? "Withdraw approval" : "Approve publication"}
          </button>
          <Link href={`/publications/${id}/export`} className="btn">
            Export →
          </Link>
        </div>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[210px_minmax(0,1fr)_370px]">
        {/* Left: page rail */}
        <aside className="order-2 lg:order-1">
          <div className="eyebrow mb-3">Pages · reorder with arrows</div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            {pub.pages.map((p, i) => {
              const info = PAGE_ROLES.find((r) => r.role === p.role)!;
              const selected = i === idx;
              return (
                <div key={p.id} className={`border p-2 transition-colors ${selected ? "border-[#151719] bg-white/70" : "app-rule bg-white/30"}`}>
                  <button className="block w-full text-left" onClick={() => setIdx(i)} aria-label={`Edit page ${i + 1}`}>
                    <div className="flex justify-center bg-[#EFE8DC] py-2">
                      {studio.loaded && (
                        <LivePage pub={pub} index={i} format={format} logoUrl={studio.logoUrl} assetKinds={studio.assetKinds} maxWidth={150} maxHeight={200} />
                      )}
                    </div>
                  </button>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold tracking-[0.12em]">{info.number} · {info.label.toUpperCase()}</div>
                      <div className="truncate text-[11px] text-black/55">{templateById(p.templateId).name}</div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button className="btn btn-ghost !px-2 !py-1 text-[12px]" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move up">↑</button>
                      <button className="btn btn-ghost !px-2 !py-1 text-[12px]" onClick={() => move(i, i + 1)} disabled={i === pub.pages.length - 1} aria-label="Move down">↓</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-6 hidden text-[12px] leading-relaxed text-black/60 lg:block">
            Pages export in this order. Each page keeps its role, so the cover always opens the issue unless you move it.
          </div>
        </aside>

        {/* Centre: live publication */}
        <section className="order-1 lg:order-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {!spread && (
                <>
                  <button className="btn btn-ghost !px-3" onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0}>←</button>
                  <div className="text-[13px]">
                    <span className="font-semibold">{roleInfo.number}</span> {roleInfo.label} <span className="text-black/50">· {tpl.name}</span>
                  </div>
                  <button className="btn btn-ghost !px-3" onClick={() => setIdx((i) => Math.min(pub.pages.length - 1, i + 1))} disabled={idx === pub.pages.length - 1}>→</button>
                </>
              )}
              {spread && <div className="text-[13px] font-semibold">Spread · all four pages in order</div>}
            </div>
            <div className="flex items-center gap-1 text-[12px]">
              {(Object.keys(FORMATS) as FormatKey[]).map((k) => (
                <button
                  key={k}
                  className={`px-3 py-1.5 border ${format === k ? "bg-[#151719] text-[#F7F2EA] border-[#151719]" : "app-rule hover:bg-black/5"}`}
                  onClick={() => {
                    setFormat(k);
                    setPubLocal({ format: k }, { format: k });
                  }}
                >
                  {FORMATS[k].ratio} · {FORMATS[k].label.split(" ")[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 flex justify-center">
            {!spread ? (
              <div className="w-full">
                <LivePage pub={pub} index={idx} format={format} logoUrl={studio.logoUrl} assetKinds={studio.assetKinds} maxWidth={660} maxHeight={840} />
              </div>
            ) : (
              <div className="grid w-full grid-cols-2 gap-6 xl:grid-cols-4">
                {pub.pages.map((_, i) => (
                  <button key={i} onClick={() => { setIdx(i); setSpread(false); }} className="text-left">
                    <LivePage pub={pub} index={i} format={format} logoUrl={studio.logoUrl} assetKinds={studio.assetKinds} maxWidth={320} maxHeight={560} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="mt-4 text-center text-[12px] text-black/55">
            Actual export size {f.width} × {f.height} px ({f.ratio}). Preview is scaled from the same page renderer used for export.
          </div>
        </section>

        {/* Right: controls */}
        <aside className="order-3 min-w-0">
          <div className="flex border-b app-rule">
            {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 py-2.5 text-[12px] font-semibold tracking-[0.04em] border-b-2 -mb-px ${tab === t ? "border-[#D6001C] text-[#151719]" : "border-transparent text-black/50 hover:text-black"}`}
              >
                {TAB_LABELS[t]}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-5 lg:max-h-[calc(100vh-180px)] lg:overflow-y-auto lg:pr-1">
            {tab === "words" && (
              <WordsPanel page={page} tplFields={tpl.fields} onChange={setContent} />
            )}
            {tab === "images" && (
              <ImagesPanel
                key={page.id}
                page={page}
                publication={pub}
                assets={studio.assets}
                onChange={setImages}
                onUploaded={studio.refresh}
              />
            )}
            {tab === "layout" && (
              <LayoutPanel page={page} onChange={setPageMeta} />
            )}
            {tab === "publication" && (
              <PublicationPanel
                pub={pub}
                format={format}
                onChange={(patch, body) => setPubLocal(patch, body)}
                onDelete={deletePub}
                onSuggest={() => setAssist("social")}
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="eyebrow block mb-1.5">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] leading-snug text-black/50">{hint}</span>}
    </label>
  );
}

function WordsPanel({ page, tplFields, onChange }: { page: PageView; tplFields: string[]; onChange: (p: Partial<PageContent>) => void }) {
  const c = page.content;
  const has = (k: string) => tplFields.includes(k);
  return (
    <div className="space-y-4">
      <div className="border app-rule bg-white/40 p-3 text-[12px] leading-relaxed text-black/65">
        <span className="font-semibold text-[#151719]">Suggested visual: </span>
        {c.visualBrief ?? "None suggested."}
      </div>

      {has("kicker") && (
        <Field label="Kicker">
          <input className="field-input" value={c.kicker ?? ""} onChange={(e) => onChange({ kicker: e.target.value })} />
        </Field>
      )}
      {has("headline") && (
        <Field label="Headline" hint="Press Enter to set a deliberate line break. Keep to three lines.">
          <textarea className="field-input display !text-[18px] !leading-snug min-h-[96px]" value={c.headline} onChange={(e) => onChange({ headline: e.target.value })} />
        </Field>
      )}
      {has("highlight") && (
        <Field label="Crimson highlight" hint="Copy an exact word or phrase from the headline.">
          <input className="field-input" value={c.highlight ?? ""} onChange={(e) => onChange({ highlight: e.target.value || undefined })} />
        </Field>
      )}
      {has("deck") && (
        <Field label="Subheading">
          <textarea className="field-input min-h-[70px]" value={c.deck ?? ""} onChange={(e) => onChange({ deck: e.target.value })} />
        </Field>
      )}
      {has("supporting") && (
        <Field label="Serif accent line" hint="Set in Liberation Serif Italic. One short line.">
          <input className="field-input" value={c.supporting ?? ""} onChange={(e) => onChange({ supporting: e.target.value })} />
        </Field>
      )}
      {has("body") && (
        <Field label="Body copy" hint="Separate paragraphs with a blank line. Around 60 words each.">
          <textarea
            className="field-input min-h-[220px] text-[14px] leading-relaxed"
            value={c.body.join("\n\n")}
            onChange={(e) => onChange({ body: e.target.value.split("\n\n") })}
          />
        </Field>
      )}
      {has("pullQuote") && (
        <Field label="Pull quote">
          <textarea className="field-input min-h-[80px]" value={c.pullQuote ?? ""} onChange={(e) => onChange({ pullQuote: e.target.value || undefined })} />
        </Field>
      )}
      {has("pullQuoteBy") && (
        <Field label="Quote attribution">
          <input className="field-input" value={c.pullQuoteBy ?? ""} onChange={(e) => onChange({ pullQuoteBy: e.target.value || undefined })} />
        </Field>
      )}
      {has("takeaway") && (
        <Field label="Takeaway">
          <textarea className="field-input min-h-[60px]" value={c.takeaway ?? ""} onChange={(e) => onChange({ takeaway: e.target.value || undefined })} />
        </Field>
      )}
      {has("figureLabel") && (
        <Field label="Figure caption">
          <input className="field-input" value={c.figureLabel ?? ""} onChange={(e) => onChange({ figureLabel: e.target.value || undefined })} />
        </Field>
      )}
      {has("diagram") && c.diagram && (
        <div className="space-y-3 border app-rule p-3">
          <div className="eyebrow">Boundary diagram</div>
          <Field label="Boundary label">
            <input className="field-input" value={c.diagram.boundary} onChange={(e) => onChange({ diagram: { ...c.diagram!, boundary: e.target.value } })} />
          </Field>
          <Field label="Outside the boundary (one per line, max 4)">
            <textarea className="field-input min-h-[70px]" value={c.diagram.outside.join("\n")} onChange={(e) => onChange({ diagram: { ...c.diagram!, outside: e.target.value.split("\n").filter(Boolean).slice(0, 4) } })} />
          </Field>
          <Field label="Inside the boundary (one per line, max 4)">
            <textarea className="field-input min-h-[90px]" value={c.diagram.inside.join("\n")} onChange={(e) => onChange({ diagram: { ...c.diagram!, inside: e.target.value.split("\n").filter(Boolean).slice(0, 4) } })} />
          </Field>
        </div>
      )}
      {has("meta") && (
        <div className="grid grid-cols-3 gap-2">
          <Field label="Report no.">
            <input className="field-input" value={c.meta?.reportNo ?? ""} onChange={(e) => onChange({ meta: { ...c.meta, reportNo: e.target.value } })} />
          </Field>
          <Field label="Location">
            <input className="field-input" value={c.meta?.location ?? ""} onChange={(e) => onChange({ meta: { ...c.meta, location: e.target.value } })} />
          </Field>
          <Field label="Date">
            <input className="field-input" value={c.meta?.date ?? ""} onChange={(e) => onChange({ meta: { ...c.meta, date: e.target.value } })} />
          </Field>
        </div>
      )}
      {has("cta") && (
        <Field label="Call to action">
          <input className="field-input" value={c.cta ?? ""} onChange={(e) => onChange({ cta: e.target.value })} />
        </Field>
      )}
      {has("ctaNote") && (
        <Field label="Call to action note">
          <textarea className="field-input min-h-[60px]" value={c.ctaNote ?? ""} onChange={(e) => onChange({ ctaNote: e.target.value })} />
        </Field>
      )}
      <div className="text-[12px] leading-relaxed text-black/55">
        Contact details are fixed by the brand system: {DEFAULT_CONTACT.website} · {DEFAULT_CONTACT.email}
      </div>
    </div>
  );
}

function LayoutPanel({ page, onChange }: { page: PageView; onChange: (p: { templateId?: string; accent?: AccentKey }) => void }) {
  const options = TEMPLATES.filter((t) => t.roles.includes(page.role));
  return (
    <div className="space-y-6">
      <div>
        <div className="eyebrow mb-3">Composition</div>
        <div className="space-y-2">
          {options.map((t) => {
            const active = t.id === page.templateId;
            return (
              <label key={t.id} className={`block cursor-pointer border p-3 ${active ? "border-[#151719] bg-white/70" : "app-rule hover:bg-white/40"}`}>
                <input type="radio" name="template" className="sr-only" checked={active} onChange={() => onChange({ templateId: t.id })} />
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-semibold">{t.name}</span>
                  {active && <span className="text-[11px] text-[#D6001C]">Selected</span>}
                </div>
                <div className="mt-1 text-[12px] leading-snug text-black/60">{t.description}</div>
                {active && (
                  <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-black/55">
                    {t.rules.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                )}
              </label>
            );
          })}
        </div>
        {options.length === 1 && (
          <p className="mt-3 text-[12px] text-black/55">The cover is always the Bold Cover so every issue opens the same way.</p>
        )}
      </div>

      <div>
        <div className="eyebrow mb-3">Accent colour (brand approved)</div>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(ACCENTS) as AccentKey[]).map((k) => (
            <button
              key={k}
              onClick={() => onChange({ accent: k })}
              className={`border p-2 text-left ${page.accent === k ? "border-[#151719] bg-white/70" : "app-rule"}`}
            >
              <span className="block h-6 w-full" style={{ background: ACCENTS[k].hex }} />
              <span className="mt-2 block text-[12px] font-semibold">{ACCENTS[k].label}</span>
              <span className="block text-[10px] text-black/50">{ACCENTS[k].hex}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[12px] leading-relaxed text-black/55">
          Crimson is the default emphasis. Ochre suits field and craft stories. Ink keeps technical pages quiet. Colours outside the brand palette are not available.
        </p>
      </div>

      <div className="border app-rule p-3 text-[12px] leading-relaxed text-black/60">
        Typography, margins, logo placement and page numbering are fixed by the template system. Only the composition, accent and content change.
      </div>
    </div>
  );
}

function PublicationPanel({
  pub,
  format,
  onChange,
  onDelete,
  onSuggest,
}: {
  pub: PublicationView;
  format: FormatKey;
  onChange: (patch: Partial<PublicationView>, body?: Record<string, unknown>) => void;
  onDelete: () => void;
  onSuggest: () => void;
}) {
  const meta = pub.meta;
  return (
    <div className="space-y-5">
      <Field label="Subtitle">
        <textarea className="field-input min-h-[70px]" value={pub.subtitle} onChange={(e) => onChange({ subtitle: e.target.value }, { subtitle: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Series">
          <select className="field-input" value={pub.series} onChange={(e) => onChange({ series: e.target.value }, { series: e.target.value })}>
            {SERIES.map((s) => (
              <option key={s.slug} value={s.slug}>{s.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Issue number">
          <input
            type="number"
            min={1}
            className="field-input"
            value={pub.issueNumber}
            onChange={(e) => onChange({ issueNumber: Number(e.target.value) || 1 }, { issueNumber: Number(e.target.value) || 1 })}
          />
        </Field>
      </div>
      <Field label="Issue date">
        <input className="field-input" value={pub.issueDate} onChange={(e) => onChange({ issueDate: e.target.value }, { issueDate: e.target.value })} />
      </Field>
      <Field label="Default export format" hint={`${FORMATS[format].label}: ${FORMATS[format].use}`}>
        <select className="field-input" value={format} onChange={(e) => onChange({ format: e.target.value as FormatKey }, { format: e.target.value })}>
          {(Object.keys(FORMATS) as FormatKey[]).map((k) => (
            <option key={k} value={k}>{FORMATS[k].label} ({FORMATS[k].ratio})</option>
          ))}
        </select>
      </Field>

      <div className="border-t app-rule pt-5 space-y-4">
        <div className="art-actions"><div className="eyebrow">Social copy</div>
          <button type="button" className="art-link" onClick={onSuggest}><Feather size={14} /> Suggest caption</button>
        </div>
        <Field label="Caption">
          <textarea
            className="field-input min-h-[130px] text-[14px] leading-relaxed"
            value={meta.socialCaption}
            onChange={(e) => onChange({ meta: { ...meta, socialCaption: e.target.value } }, { meta: { ...meta, socialCaption: e.target.value } })}
          />
        </Field>
        <Field label="Hashtags">
          <input className="field-input" value={meta.hashtags} onChange={(e) => onChange({ meta: { ...meta, hashtags: e.target.value } }, { meta: { ...meta, hashtags: e.target.value } })} />
        </Field>
        <Field label="Website link">
          <input className="field-input" value={meta.websiteLink} onChange={(e) => onChange({ meta: { ...meta, websiteLink: e.target.value } }, { meta: { ...meta, websiteLink: e.target.value } })} />
        </Field>
      </div>

      {meta.placeholdersNeeded && meta.placeholdersNeeded.length > 0 && (
        <div className="border border-[#CD7C32] bg-[#E7CCB1]/40 p-3">
          <div className="eyebrow mb-2 !text-[#151719]">Placeholders to resolve before approval</div>
          <ul className="list-disc space-y-1 pl-4 text-[12px] leading-relaxed">
            {meta.placeholdersNeeded.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </div>
      )}
      {meta.writingModel && <p className="art-hint">First draft: {meta.writingModel}</p>}
      {meta.modelNote && <p className="text-[12px] leading-relaxed text-black/55">{meta.modelNote}</p>}

      <div className="border-t app-rule pt-5 space-y-2">
        <div className="eyebrow">Review status</div>
        <div className="grid grid-cols-3 gap-2 text-[12px]">
          {(["draft", "in_review", "approved"] as PublicationStatus[]).map((s) => (
            <button
              key={s}
              onClick={() => onChange({ status: s }, { status: s })}
              className={`border px-2 py-2 ${pub.status === s ? "bg-[#151719] text-[#F7F2EA] border-[#151719]" : "app-rule hover:bg-black/5"}`}
            >
              {s === "in_review" ? "In review" : s === "approved" ? "Approved" : "Draft"}
            </button>
          ))}
        </div>
      </div>

      <button className="text-[12px] text-[#D6001C] underline underline-offset-2" onClick={onDelete}>
        Delete this publication
      </button>
    </div>
  );
}

export const EDITOR_TEMPLATE_IDS = TEMPLATES.map((t) => t.id);
export type { FormatKey };
