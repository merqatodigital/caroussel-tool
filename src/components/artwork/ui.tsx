"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bookmark, ChevronDown, LoaderCircle, X } from "lucide-react";
import { KINDS, SUBJECTS } from "@/lib/artwork";
import type { ArtworkFields } from "@/lib/artwork-client";
import type { AssetView } from "@/lib/types";

export function ArtDialog({ label, className = "", onClose, children, locked }: {
  label: string; className?: string; onClose: () => void; children: ReactNode; locked?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog} aria-label={label} className={`art-dialog ${className}`}
      onCancel={(event) => { event.preventDefault(); event.stopPropagation(); if (!locked) onClose(); }}
      onClick={(event) => { if (!locked && event.target === event.currentTarget) onClose(); }}
    >
      <div className="art-dialog-inner">
        <button type="button" className="art-icon art-dialog-close" aria-label="Close dialog" disabled={locked} onClick={onClose}><X /></button>
        {children}
      </div>
    </dialog>
  );
}

export function SaveButton({ asset, onSave, withLabel }: {
  asset: AssetView; onSave: (asset: AssetView) => Promise<void>; withLabel?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const label = asset.saved ? `Remove ${asset.name} from saved artwork` : `Save ${asset.name} to bookmarks`;
  return (
    <button type="button" className={`art-icon art-save${withLabel ? " with-name" : ""}`} aria-label={label}
      aria-pressed={asset.saved} disabled={busy} title={asset.saved ? "Remove bookmark" : "Save to bookmarks"}
      onClick={async () => { setBusy(true); try { await onSave(asset); } finally { setBusy(false); } }}>
      {busy ? <LoaderCircle className="animate-spin" /> : <Bookmark fill={asset.saved ? "currentColor" : "none"} />}
      {withLabel && <span>{asset.saved ? "Bookmarked" : "Bookmark"}</span>}
    </button>
  );
}

export function ArtSelect({label, value, onChange, children, disabled}: {
  label: string; value: string; onChange: (v: string) => void; children: ReactNode; disabled?: boolean;
}) {
  return (
    <label className="art-label">
      <span>{label}</span>
      <span className="art-select-wrap">
        <select className="art-field" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
          {children}
        </select>
        <ChevronDown size={16} />
      </span>
    </label>
  );
}

export function SubjectSelect({ value, onChange, all }: { value: string; onChange: (v: string) => void; all?: boolean }) {
  return <ArtSelect label="Subject" value={value} onChange={onChange}>
    <option value="">{all ? "All subjects" : "Unassigned"}</option>
    {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
  </ArtSelect>;
}

export function KindSelect({ value, onChange, all }: { value: string; onChange: (v: string) => void; all?: boolean }) {
  return <ArtSelect label="Type" value={value} onChange={onChange}>
    {all && <option value="">All types</option>}
    {Object.entries(KINDS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
  </ArtSelect>;
}

export function ArtworkFormFields({ fields, onChange, fixedKind = false, batch = false }: {
  fields: ArtworkFields; onChange: (patch: Partial<ArtworkFields>) => void; fixedKind?: boolean; batch?: boolean;
}) {
  return (
    <>
      {!batch && <label className="art-label"><span>Title</span>
        <input className="art-field" placeholder="Artwork title" maxLength={160} value={fields.name} required onChange={(e) => onChange({ name: e.target.value })} />
      </label>}
      <div className={fixedKind ? "" : "art-field-pair"}>
        {!fixedKind && <KindSelect value={fields.kind} onChange={(kind) => onChange({ kind })} />}
        <SubjectSelect value={fields.subject} onChange={(subject) => onChange({ subject })} />
      </div>
      <label className="art-label"><span>Credit <small>Optional</small></span>
        <input className="art-field" placeholder="Photographer, artist or source" maxLength={160} value={fields.credit} onChange={(e) => onChange({ credit: e.target.value })} />
      </label>
      <label className="art-label"><span>Description <small>Optional</small></span>
        <textarea className="art-field" value={fields.description} rows={2} maxLength={400} placeholder="Describe the image to help find it later" onChange={(e) => onChange({ description: e.target.value })} />
      </label>
    </>
  );
}
