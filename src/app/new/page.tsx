/* eslint-disable @next/next/no-img-element */
"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowRight, Images, LoaderCircle, X } from "lucide-react";
import { ArtworkPicker } from "@/components/artwork/catalogue";
import { WriterControl } from "@/components/ai/controls";
import { useWriting } from "@/components/ai/context";
import { writeStory } from "@/lib/ai/writing-client";
import { WritingError, providerNames } from "@/lib/ai/models";
import { messageOf } from "@/lib/artwork-client";
import { useStudio } from "@/lib/use-studio";
import { previewUrl } from "@/lib/artwork";
import { ACCENTS, SERIES, FORMATS } from "@/lib/brand";
import type { FormatKey } from "@/lib/types";
import "./new.css";

const EXAMPLES = [
  {
    label: "Hotel booking data",
    brief: "A small resort uses a booking tool, a messaging app, a spreadsheet for housekeeping and a payments dashboard. Guest history is spread across all four. The owner cannot easily see repeat guests or export a clean record. We want to explain why this matters and what a self-hosted alternative could look like.",
    series: "own-your-infrastructure",
  },
  {
    label: "A café's website enquiries",
    brief: "A café in Puerto Princesa gets enquiries by phone, Facebook messages and a contact form. Nothing is recorded in one place, so follow-ups are missed. Write about why a website is only one part of the business system, and what a simple shared inbox could change.",
    series: "business-after-the-website",
  },
];

export default function NewStoryPage() {
  return <Suspense fallback={<p className="p-10 text-center">Opening the story desk…</p>}><StoryDesk /></Suspense>;
}

function StoryDesk() {
  const router = useRouter();
  const params = useSearchParams();
  const studio = useStudio();
  const { active, markFailure } = useWriting();
  const [picking, setPicking] = useState(false);
  const [coverId, setCoverId] = useState<number | null>(() => Number(params.get("cover")) || null);
  const cover = studio.assets.find((a) => a.id === coverId && a.kind !== "logo");
  const [brief, setBrief] = useState("");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [series, setSeries] = useState(SERIES[0].slug);
  const [format, setFormat] = useState<FormatKey>("instagram");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = active.status === "synced";
  const canDraft = !busy && brief.trim().length >= 20 && (!coverId || studio.loaded);

  async function submit(withAI: boolean) {
    if (!canDraft) return;
    setBusy(true); setError(null);
    try {
      const data = await writeStory({ brief: brief.trim(), title: title.trim(), subject: subject.trim(), series, format, coverAssetId: cover?.id },
        withAI ? active : { provider: "manual", model: "" });
      if (data.connectionError) markFailure(active, data.connectionError);
      try { sessionStorage.setItem("mq-last-note", data.note); } catch { /* Storage may be disabled in an embedded preview. */ }
      router.push(`/publications/${data.publication.id}`);
    } catch (e) {
      if (withAI && e instanceof WritingError && e.status !== 422) markFailure(active, messageOf(e));
      setError(messageOf(e)); setBusy(false);
    }
  }

  return (
    <div className="art-page">
      <div className="art-wrap story-page">
        <div className="art-heading"><div><h1 className="display">Brief the desk<span>.</span></h1>
          <p>Start a four-page issue from a business problem, a project or your rough notes.</p>
        </div></div>
        <div className="story-layout">
          <div>
            <fieldset disabled={busy} className="story-form">
              <label className="art-label"><span>Working title <small>Optional</small></span>
                <input className="art-field" maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="YOUR OWN OPERATING SYSTEM" />
              </label>
              <label className="art-label"><span>Subject <small>Optional</small></span>
                <input className="art-field" maxLength={300} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Hospitality data, a café website, a project in Palawan…" />
              </label>
              <div>
                <label className="art-label"><span>Brief, notes or source material</span>
                  <textarea className="art-field" maxLength={30000} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="What happened? What changed? Include only verified details and figures." />
                </label>
                <div className="art-actions art-hint mt-2"><span>{brief.trim().length < 20 ? "Enter at least 20 characters." : "Ready to draft."}</span><span>{brief.length.toLocaleString()} characters</span></div>
              </div>
              <div>
                <div className="art-label mb-2"><span>Cover artwork <small>Optional</small></span></div>
                <div className="flex flex-wrap items-center gap-3">
                  {cover && <>
                    <img className="w-28 h-20 object-contain bg-paper" src={previewUrl(cover)} alt={cover.name} />
                    <span className="text-sm font-semibold break-all">{cover.name}</span>
                    <button type="button" className="art-icon" aria-label="Remove cover artwork" onClick={() => setCoverId(null)}><X /></button>
                  </>}
                  <button type="button" className="art-button" disabled={!studio.loaded} onClick={() => setPicking(true)}><Images />{cover ? "Change artwork" : "Browse artwork"}</button>
                </div>
                {picking && <ArtworkPicker assets={studio.assets} chosenId={coverId} onClose={() => setPicking(false)} onSelect={(asset) => { setCoverId(asset.id); setPicking(false); }} />}
              </div>
              {error && <div role="alert" className="writer-warning">{error}</div>}
              <div className="story-submit">
                <button className="art-button red" disabled={!canDraft || active.status === "checking"} onClick={() => submit(ready)}>
                  {busy ? <><LoaderCircle className="animate-spin" /> Drafting four pages…</> : <>{active.status === "checking" ? "Checking model…" : ready ? "Generate the story" : "Create draft from notes"}<ArrowRight /></>}
                </button>
                {ready && <button type="button" className="art-link" disabled={!canDraft} onClick={() => submit(false)}>Draft without AI</button>}
                <p className="art-hint">{ready ? `Only text goes to ${providerNames[active.provider]}. Check all claims before approval.` : "Uses your own words without calling a model. Missing information is marked for review."}</p>
              </div>
            </fieldset>
            <section className="story-examples">
              <h2 className="display">Starting points</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {EXAMPLES.map((ex) => (
                  <button key={ex.label} type="button" disabled={busy} onClick={() => { setBrief(ex.brief); setSeries(ex.series); }}>
                    <strong>{ex.label}</strong><p className="art-hint line-clamp-3">{ex.brief}</p>
                  </button>
                ))}
              </div>
            </section>
          </div>
          <aside className="story-sidebar">
            <WriterControl disabled={busy} />
            <fieldset className="story-series" disabled={busy}>
              <legend className="display">Editorial series</legend>
              {SERIES.map((s) => <label key={s.slug}>
                <input type="radio" name="series" checked={series === s.slug} onChange={() => setSeries(s.slug)} />
                <span><strong>{s.name}</strong><small>{s.tagline}</small></span>
                <i style={{ background: ACCENTS[s.defaultAccent].hex }} />
              </label>)}
            </fieldset>
            <fieldset disabled={busy}>
              <legend className="display">Default format</legend>
              <div className="art-segment">
                {(Object.keys(FORMATS) as FormatKey[]).map((k) => (
                  <button key={k} type="button" onClick={() => setFormat(k)} aria-pressed={format === k}>
                    {FORMATS[k].label.split(" ")[0]} · {FORMATS[k].ratio}
                  </button>
                ))}
              </div>
            </fieldset>
          </aside>
        </div>
      </div>
    </div>
  );
}
