/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Menu, Plus, X } from "lucide-react";
import { ModelLight } from "@/components/ai/status";
import { ModelDialog } from "@/components/ai/controls";
import { useWriting } from "@/components/ai/context";

const LINKS = [
  ["/publications", "Publications"],
  ["/templates", "Templates"],
  ["/artwork", "Artwork Library"],
  ["/brand", "Brand Settings"],
  ["/exports", "Export History"],
];

export function StudioHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [models, setModels] = useState(false);
  const { active } = useWriting();
  const editing = pathname.startsWith("/new") || /^\/publications\/\d+$/.test(pathname);
  const [logo, setLogo] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/settings", { signal: controller.signal, cache: "no-store" }).then((r) => r.json())
      .then((response) => setLogo(response.brand?.logoAssetId ?? null)).catch(() => {});
    const change = (e: Event) => { controller.abort(); setLogo((e as CustomEvent<number | null>).detail); };
    window.addEventListener("studio-logo", change);
    return () => { controller.abort(); window.removeEventListener("studio-logo", change); };
  }, []);
  useEffect(() => {
    if (!open) return;
    function escape(e: KeyboardEvent) { if (e.key === "Escape") setOpen(false); }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [open]);
  return (
    <header className="studio-bar">
      <div className="studio-bar-inner art-wrap">
        <Link className="studio-title" href="/publications" aria-label="MerQato Editorial Studio · Publications" onClick={() => setOpen(false)}>
          {logo ? <img src={`/api/assets/${logo}`} alt="MerQato Digital" /> : <BookOpen size={32} strokeWidth={1.8} aria-hidden="true" />}
          <span>{!logo && <b>MerQato</b>}<small>Editorial Studio</small></span>
        </Link>
        <nav className={`studio-nav${open ? " expanded" : ""}`} id="studio-navigation" aria-label="Main navigation">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={pathname.startsWith(href) ? "page" : undefined}>{label}</Link>
          ))}
          <Link className="studio-model-nav" href="/models" aria-current={pathname === "/models" ? "page" : undefined} aria-label="AI Models" title={active.detail}
            onClick={(e) => {
              setOpen(false);
              if (editing && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); setModels(true); }
            }}>AI Models <ModelLight /></Link>
        </nav>
        <Link href="/new" className="studio-new" onClick={() => setOpen(false)}><Plus size={18} /> New Story</Link>
        <button type="button" aria-expanded={open} aria-controls="studio-navigation" aria-label={open ? "Close navigation" : "Open navigation"} className="studio-menu" onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {models && <ModelDialog onClose={() => setModels(false)} />}
      {open && <button type="button" tabIndex={-1} className="studio-dismiss" aria-label="Dismiss navigation" onClick={() => setOpen(false)} />}
    </header>
  );
}
