"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { WriterControl } from "@/components/ai/controls";
import { ACCENTS, BRAND, SERIES, DEFAULT_CONTACT } from "@/lib/brand";
import { useStudio } from "@/lib/use-studio";
import { addArtwork, getJSON, messageOf } from "@/lib/artwork-client";

const PALETTE: { name: string; hex: string; role: string }[] = [
  { name: "Paper", hex: BRAND.paper, role: "Primary background for light editorial work" },
  { name: "Ink", hex: BRAND.ink, role: "Primary type and linework" },
  { name: "Slate", hex: BRAND.slate, role: "Body copy and dark surfaces" },
  { name: "Crimson", hex: BRAND.crimson, role: "Deliberate accent only. Never a background for everything." },
  { name: "Sand", hex: BRAND.sand, role: "Supporting panels and illustration tone" },
  { name: "Ochre", hex: BRAND.ochre, role: "Editorial illustration and field-story accents" },
];

export default function BrandPage() {
  const studio = useStudio();
  const [saved, setSaved] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const changeLogo = async (file?: File) => {
    setUploading(true);
    try {
      const logo = file ? await addArtwork(file, {
        kind: "logo", name: "MerQato logo", credit: "MerQato Digital", subject: "", description: "Original logo artwork",
      }) : null;
      const logoAssetId = logo?.asset.id ?? null;
      await getJSON("/api/settings", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brand: { logoAssetId } }),
      });
      await studio.refresh();
      window.dispatchEvent(new CustomEvent("studio-logo", { detail: logoAssetId }));
      setSaved(file ? "Original logo saved." : "Studio logo removed. The file remains in the library.");
    } catch (e) { setSaved(messageOf(e)); }
    finally { setUploading(false); }
  };

  return (
    <div className="art-page">
      <div className="art-wrap brand-wrap">
        <div className="art-heading">
          <div>
            <h1 className="display">Brand settings<span>.</span></h1>
            <p>One colour palette, type system and identity across every issue.</p>
          </div>
          <Link className="art-button ink" href="/models">Manage AI models <ArrowRight /></Link>
        </div>

      {saved && <div className="mt-6 border border-[#151719] px-4 py-2.5 text-[13px]">{saved}</div>}

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <section className="space-y-8">
          <div>
            <div className="eyebrow mb-3">Colour palette</div>
            <div className="grid grid-cols-3 gap-3">
              {PALETTE.map((c) => (
                <div key={c.name} className="border app-rule p-2 bg-white/40">
                  <div className="h-16 border border-black/10" style={{ background: c.hex }} />
                  <div className="mt-2 text-[13px] font-semibold">{c.name}</div>
                  <div className="text-[11px] text-black/55">{c.hex}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2 text-[12px] leading-relaxed text-black/65">
              {PALETTE.map((c) => (
                <div key={c.name}><span className="font-semibold text-[#151719]">{c.name}:</span> {c.role}</div>
              ))}
            </div>
          </div>

          <div>
            <div className="eyebrow mb-3">Editorial accents available in the editor</div>
            <div className="flex flex-wrap gap-3">
              {Object.entries(ACCENTS).map(([k, a]) => (
                <div key={k} className="flex items-center gap-2 text-[13px]">
                  <span className="inline-block h-4 w-4" style={{ background: a.hex }} />
                  {a.label} <span className="text-black/50">{a.hex}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="eyebrow mb-3">Typography</div>
            <div className="space-y-4 border app-rule bg-white/40 p-5">
              <div>
                <div className="display text-[44px] leading-none">Open Sans Condensed Bold</div>
                <div className="mt-1 text-[12px] text-black/55">Large headlines. Set tight, uppercase, in three lines at most.</div>
              </div>
              <div>
                <div className="text-[18px] font-semibold">Open Sans</div>
                <div className="text-[12px] text-black/55">Body copy, interface, buttons and labels.</div>
              </div>
              <div>
                <div className="font-serif text-[22px] italic">Liberation Serif Italic</div>
                <div className="text-[12px] text-black/55">Short editorial accents and supporting lines.</div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="eyebrow">Contact details fixed in every issue</div>
            <div className="text-[14px]">{DEFAULT_CONTACT.website} · {DEFAULT_CONTACT.email}</div>
          </div>
        </section>

        <section className="space-y-8 min-w-0">
          <div>
            <WriterControl />
            <p className="mt-3 text-[13px] leading-relaxed text-black/65">Open the writing model to manage your OpenRouter API key, refresh free and paid models, or use Ollama on your machine.</p>
          </div>
          <div>
            <div className="eyebrow mb-3">MerQato logo</div>
            <div className="border app-rule bg-white/40 p-5 space-y-4">
              <div className="flex h-28 items-center justify-center bg-[#F7F2EA] border border-dashed border-black/20 p-4">
                {studio.logoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={studio.logoUrl} alt="MerQato logo" className="max-h-full max-w-full object-contain" />
                ) : (
                  <span className="text-[12px] text-black/50">No logo file yet. A plain running head is used instead.</span>
                )}
              </div>
              <p className="text-[12px] leading-relaxed text-black/65">
                Upload the original MerQato logo artwork here, exactly as supplied. It is never redrawn or retyped. Keep the clear space
                shown in the brand guidelines: at least half the symbol height on all sides. Use the symbol alone for avatars.
              </p>
              <div className="flex flex-wrap gap-2">
                <label className="btn cursor-pointer">
                  {uploading ? "Uploading…" : studio.logoUrl ? "Replace logo file" : "Upload logo file"}
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading} onChange={(e) => { if (e.target.files?.[0]) void changeLogo(e.target.files[0]); e.target.value = ""; }} />
                </label>
                {studio.logoUrl && <button className="btn btn-ghost" disabled={uploading} onClick={() => changeLogo()}>Remove</button>}
              </div>
            </div>
          </div>

          <div>
            <div className="eyebrow mb-3">Editorial series</div>
            <div className="divide-y divide-black/10 border-y app-rule">
              {SERIES.map((s) => (
                <div key={s.slug} className="py-3">
                  <div className="flex items-center gap-2 text-[14px] font-semibold">
                    <span className="inline-block h-2.5 w-2.5" style={{ background: ACCENTS[s.defaultAccent].hex }} />
                    {s.name}
                  </div>
                  <div className="mt-1 text-[12px] text-black/65">{s.tagline}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
      </div>
    </div>
  );
}
