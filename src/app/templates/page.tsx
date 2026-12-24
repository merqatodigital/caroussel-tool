"use client";

import { useEffect, useState } from "react";
import type { PublicationView, PageView } from "@/lib/types";
import { TEMPLATES, PAGE_ROLES, FORMATS } from "@/lib/brand";
import { LivePage } from "@/components/publication/live-preview";
import { useStudio } from "@/lib/use-studio";

export default function TemplatesPage() {
  const [pub, setPub] = useState<PublicationView | null>(null);
  const studio = useStudio();

  useEffect(() => {
    fetch("/api/seed", { method: "POST" })
      .then((r) => r.json())
      .then((d) => setPub(d.publication));
  }, []);

  // Each template is rendered with real reference copy from the demo issue,
  // so the gallery shows the true composition rather than a schematic.
  const sample = (templateId: string): PublicationView | null => {
    if (!pub) return null;
    const tpl = TEMPLATES.find((t) => t.id === templateId)!;
    const source: PageView =
      pub.pages.find((p) => tpl.roles.includes(p.role)) ?? pub.pages[0];
    const page: PageView = {
      ...source,
      id: -1,
      templateId,
      role: tpl.roles[0],
      content: {
        ...source.content,
        ...(templateId === "technical-diagram" && !source.content.diagram
          ? { diagram: { boundary: "Owned by the business", outside: ["Payment processor", "Listing platforms"], inside: ["Guest records", "Invoices"] } }
          : {}),
        ...(templateId === "field-report" ? { meta: { reportNo: "No. 01", location: "Palawan", date: "2026" }, kicker: "Field report" } : {}),
      },
      images: source.images,
    };
    return { ...pub, pages: [page] };
  };

  return (
    <div className="mx-auto max-w-[1400px] px-4 lg:px-8 py-10">
      <div className="border-b app-rule pb-6">
        <div className="eyebrow">Templates</div>
        <h1 className="display mt-2 text-[56px] leading-[0.92]">Seven fixed compositions</h1>
        <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-black/70">
          The editor never redraws a page. It chooses one of these compositions and fills it with copy and artwork. Margins,
          type scale, the running head, the footer and page numbering are fixed in every template. The same reference copy is
          shown here at export size.
        </p>
        <div className="mt-5 flex flex-wrap gap-2 text-[12px]">
          {PAGE_ROLES.map((r) => (
            <span key={r.role} className="border app-rule px-3 py-1.5">
              <span className="font-semibold">{r.number}</span> {r.label}: <span className="text-black/60">{r.purpose}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="mt-10 grid gap-x-10 gap-y-16 md:grid-cols-2 xl:grid-cols-3">
        {TEMPLATES.map((t) => {
          const p = sample(t.id);
          return (
            <section key={t.id}>
              <div className="flex justify-center bg-[#EFE8DC] p-5">
                {p && studio.loaded ? (
                  <LivePage pub={p} index={0} format="instagram" logoUrl={studio.logoUrl} assetKinds={studio.assetKinds} maxWidth={330} maxHeight={520} />
                ) : (
                  <div className="h-[400px] w-full" />
                )}
              </div>
              <div className="mt-4">
                <div className="display text-[26px] leading-none">{t.name}</div>
                <div className="mt-1 text-[11px] tracking-[0.12em] uppercase text-black/50">
                  Used for: {t.roles.map((r) => PAGE_ROLES.find((x) => x.role === r)?.label).join(", ")}
                </div>
                <p className="mt-3 text-[13px] leading-relaxed text-black/70">{t.description}</p>
                <div className="mt-3 text-[12px]">
                  <div className="eyebrow mb-1">Image regions</div>
                  <ul className="list-disc pl-4 text-black/65">
                    {t.slots.map((s) => (
                      <li key={s.id}>
                        {s.label}: <span className="text-black/50">{s.hint}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-3 text-[12px]">
                  <div className="eyebrow mb-1">Layout rules</div>
                  <ul className="list-disc pl-4 text-black/65">
                    {t.rules.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <div className="mt-16 border-t app-rule pt-6 text-[12px] leading-relaxed text-black/60">
        Export sizes: {Object.values(FORMATS).map((f) => `${f.label} ${f.width} × ${f.height} px`).join(" · ")}. Each template
        reflows to the taller 9:16 canvas by growing its image regions and keeping the type scale.
      </div>
    </div>
  );
}
