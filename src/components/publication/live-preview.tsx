"use client";

import { useEffect, useRef, useState } from "react";
import type { FormatKey, PublicationView } from "@/lib/types";
import { FORMATS } from "@/lib/brand";
import { PublicationPage } from "@/components/publication/render";
import { buildCtx } from "@/lib/render-ctx";

type Props = {
  pub: PublicationView;
  index: number;
  format: FormatKey;
  logoUrl: string | null;
  assetKinds: Record<number, string>;
  maxWidth?: number;
  maxHeight?: number;
  className?: string;
};

// Renders the real 1080px page component and scales it to fit.
// Scaling is a CSS transform, so typography and spacing match the export exactly.
export function LivePage({ pub, index, format, logoUrl, assetKinds, maxWidth = 620, maxHeight = 2000, className }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(maxWidth);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setAvail(el.clientWidth || maxWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [maxWidth]);

  const f = FORMATS[format];
  const page = pub.pages[index];
  if (!page) return null;
  const scale = Math.min(Math.min(avail, maxWidth) / f.width, maxHeight / f.height);
  const ctx = buildCtx(pub, index, { format, logoUrl, assetKinds });

  return (
    <div ref={wrapRef} className={className} style={{ width: "100%", maxWidth, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          width: f.width * scale,
          height: f.height * scale,
          position: "relative",
          overflow: "hidden",
          boxShadow: "0 1px 0 rgba(21,23,25,0.08), 0 18px 40px -22px rgba(21,23,25,0.45)",
          background: "#F7F2EA",
        }}
      >
        <div style={{ position: "absolute", left: 0, top: 0, width: f.width, height: f.height, transform: `scale(${scale})`, transformOrigin: "top left" }}>
          <PublicationPage page={page} ctx={ctx} />
        </div>
      </div>
    </div>
  );
}
