"use client";

import { useState } from "react";
import { Check, Feather, LoaderCircle, RotateCcw } from "lucide-react";
import { ArtDialog, ArtSelect } from "@/components/artwork/ui";
import { collectCopyBrief, sourceText, TASKS, type Task, type Suggestion } from "@/lib/ai/assist";
import { askEditor } from "@/lib/ai/writing-client";
import { providerNames, WritingError } from "@/lib/ai/models";
import { PAGE_ROLES, templateById } from "@/lib/brand";
import { messageOf } from "@/lib/artwork-client";
import type { PageView, PublicationView } from "@/lib/types";
import { WriterControl } from "./controls";
import { useWriting } from "./context";

export function WritingAssistant({ pub, page, firstTask, onApply, onClose }: {
  pub: PublicationView; page: PageView; firstTask: Task;
  onApply: (task: Task, result: Suggestion) => void; onClose: () => void;
}) {
  const { active, markFailure } = useWriting();
  const fields = templateById(page.templateId).fields;
  const options = (Object.keys(TASKS) as Task[]).filter((task) => fields.includes(task) || task === "social" || task === "visualBrief");
  const [task, setTask] = useState<Task>(options.includes(firstTask) ? firstTask : "headline");
  const [direction, setDirection] = useState("");
  const [suggestion, setSuggestion] = useState<Suggestion>();
  const [by, setBy] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = sourceText(pub, page, task);
  const ready = active.status === "synced";
  const validHighlight = !suggestion?.highlight || suggestion.text.toUpperCase().includes(suggestion.highlight.toUpperCase());

  async function ask() {
    if (!ready || busy) return;
    setBusy(true); setError("");
    try {
      const result = await askEditor(collectCopyBrief(pub, page, task, direction.trim()), active);
      setSuggestion(result);
      setBy(active.info?.name || active.model);
    } catch (e) {
      if (e instanceof WritingError && e.status !== 422) markFailure(active, e.message);
      setError(messageOf(e));
    } finally { setBusy(false); }
  }

  return <ArtDialog label="Writing assistant" className="editor-assistant" onClose={onClose} locked={busy}>
    <div className="art-dialog-head"><h2 className="display">Writing assistant</h2></div>
    <section className="assistant-contents">
      <WriterControl disabled={busy} />
      <div className="assistant-target">
        <ArtSelect label="What to write" value={task} disabled={busy} onChange={(id) => {
          setTask(id as Task); setSuggestion(undefined); setError("");
        }}>{options.map((id) => <option value={id} key={id}>{TASKS[id].title}</option>)}</ArtSelect>
        <span className="eyebrow">{task === "social" ? "Whole publication" : `${String(page.position).padStart(2, "0")} · ${PAGE_ROLES.find((r) => r.role === page.role)?.label}`}</span>
      </div>
      <div className="assistant-text">
        <div>
          <h3 className="writer-label">Current copy</h3>
          <p>{current || "Nothing written yet."}</p>
        </div>
        {suggestion && <div>
          <label className="art-label"><span>Suggested copy</span>
            <textarea className="art-field" autoFocus value={suggestion.text} rows={task === "body" || task === "social" ? 6 : 4}
              onChange={(e) => setSuggestion({ ...suggestion, text: e.target.value })} />
          </label>
          {task === "headline" && <label className="art-label mt-3"><span>Highlight</span>
            <input className="art-field" value={suggestion.highlight} onChange={(e) => setSuggestion({ ...suggestion, highlight: e.target.value })} />
            {!validHighlight && <small>Use a phrase from the proposed headline or leave this empty.</small>}
          </label>}
          {task === "social" && <label className="art-label mt-3"><span>Hashtags</span>
            <textarea className="art-field" value={suggestion.hashtags} rows={2} onChange={(e) => setSuggestion({ ...suggestion, hashtags: e.target.value })} />
          </label>}
          <p className="art-hint mt-2">Suggested by {by}. Check facts before applying.</p>
        </div>}
      </div>
      <label className="art-label"><span>Editorial direction <small>Optional</small></span>
        <input className="art-field" value={direction} maxLength={480} disabled={busy} onChange={(e) => setDirection(e.target.value)} placeholder="For example: shorten this and lead with the practical problem." />
      </label>
      {error && <p className="art-error" role="alert">{error}</p>}
      <p className="art-hint">{ready ? `Only the brief and relevant text go to ${providerNames[active.provider]}. No images or layout settings are sent.` : "Connect a model above to request suggestions. Your existing copy won’t change."} {suggestion && pub.status !== "draft" && "Applying copy returns the issue to Draft."}</p>
    </section>
    <div className="art-dialog-foot assistant-buttons">
      <button type="button" className="art-link" disabled={busy} onClick={onClose}>{suggestion ? "Discard" : "Cancel"}</button>
      <button className={`art-button ${suggestion ? "" : "red"}`} type="button" disabled={!ready || busy} onClick={ask}>
        {busy ? <><LoaderCircle className="animate-spin"/> Writing…</> : suggestion ? <><RotateCcw/> Try again</> : <><Feather/> Get suggestion</>}
      </button>
      {suggestion && <button type="button" className="art-button red" disabled={!suggestion.text.trim() || !validHighlight || busy}
        onClick={() => onApply(task, { ...suggestion, text: suggestion.text.trim() })}><Check/> Apply suggestion</button>}
    </div>
  </ArtDialog>;
}
