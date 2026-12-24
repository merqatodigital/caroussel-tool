/* eslint-disable @next/next/no-img-element */
import type { CSSProperties, ReactNode } from "react";
import type { PageView, ImageSlotState, DiagramSpec } from "@/lib/types";
import { ACCENTS, BRAND, fitHeadline, DEFAULT_CONTACT } from "@/lib/brand";

// Everything a page needs to render itself at an exact pixel size.
// The same component renders the live preview (scaled with CSS) and the export (1:1).
export type RenderCtx = {
  seriesKicker: string;
  issueLabel: string; // e.g. "Issue 01 — 2026"
  pageNumber: number;
  total: number;
  websiteText: string;
  logoUrl: string | null;
  width: number;
  height: number;
  safeBottom: number;
  assetKinds: Record<number, string>;
};

const MARGIN_X = 84;
const CONTENT_W = 1080 - MARGIN_X * 2; // 912

const assetUrl = (id: number) => `/api/assets/${id}`;

/* ------------------------------------------------------------------ */
/* Shared primitives                                                    */
/* ------------------------------------------------------------------ */

function Frame({
  page,
  ctx,
  children,
}: {
  page: PageView;
  ctx: RenderCtx;
  children: ReactNode;
}) {
  const accentHex = ACCENTS[page.accent].hex;
  return (
    <div
      className="pub-page"
      data-page-role={page.role}
      style={
        {
          width: ctx.width,
          height: ctx.height,
          padding: `64px ${MARGIN_X}px ${64 + ctx.safeBottom}px`,
          display: "flex",
          flexDirection: "column",
          "--accent": accentHex,
        } as CSSProperties
      }
    >
      <header
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 44, flexShrink: 0 }}
      >
        {ctx.logoUrl ? (
          <img src={ctx.logoUrl} alt="MerQato Digital" style={{ height: 44, width: "auto", display: "block" }} />
        ) : (
          <span className="pub-condensed" style={{ fontSize: 22, letterSpacing: "0.2em" }}>
            MerQato Digital
          </span>
        )}
        <span className="pub-condensed" style={{ fontSize: 22, letterSpacing: "0.14em", color: "var(--accent)" }}>
          {ctx.seriesKicker}
        </span>
      </header>
      <div className="pub-hair" style={{ marginTop: 18, flexShrink: 0 }} />

      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", paddingTop: 32, overflow: "hidden" }}>{children}</div>

      <footer style={{ flexShrink: 0, marginTop: 28 }}>
        <div className="pub-hair" />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: 16,
            fontSize: 18,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            fontWeight: 600,
          }}
        >
          <span>{ctx.issueLabel}</span>
          <span>{ctx.websiteText}</span>
          <span className="pub-condensed" style={{ fontSize: 22, letterSpacing: "0.04em" }}>
            {String(ctx.pageNumber).padStart(2, "0")} / {String(ctx.total).padStart(2, "0")}
          </span>
        </div>
      </footer>
    </div>
  );
}

function renderHighlight(line: string, highlight?: string): ReactNode {
  if (!highlight) return line;
  const idx = line.toUpperCase().indexOf(highlight.toUpperCase());
  if (idx < 0) return line;
  return (
    <>
      {line.slice(0, idx)}
      <span className="pub-hl">{line.slice(idx, idx + highlight.length)}</span>
      {line.slice(idx + highlight.length)}
    </>
  );
}

function Headline({
  text,
  highlight,
  max,
  width = CONTENT_W,
  factor = 0.5,
  style,
}: {
  text: string;
  highlight?: string;
  max: number;
  width?: number;
  factor?: number;
  style?: CSSProperties;
}) {
  const size = fitHeadline(text, max, width, factor);
  return (
    <h1
      className="pub-condensed"
      style={{ margin: 0, fontSize: size, lineHeight: 0.9, letterSpacing: "-0.005em", ...style }}
    >
      {text.split("\n").map((line, i) => (
        <div key={i} style={{ whiteSpace: "nowrap" }}>
          {renderHighlight(line, highlight)}
        </div>
      ))}
    </h1>
  );
}

function Kicker({ children }: { children: ReactNode }) {
  return (
    <div
      className="pub-condensed"
      style={{ fontSize: 24, letterSpacing: "0.16em", color: "var(--accent)", marginBottom: 22 }}
    >
      {children}
    </div>
  );
}

function Deck({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <p style={{ margin: 0, fontSize: 34, lineHeight: 1.26, fontWeight: 600, color: BRAND.slate, ...style }}>
      {children}
    </p>
  );
}

function Body({ paragraphs, size = 28, columns = 1, style }: { paragraphs: string[]; size?: number; columns?: number; style?: CSSProperties }) {
  return (
    <div
      className="pub-body"
      style={{ fontSize: size, lineHeight: 1.5, color: BRAND.slate, columnCount: columns, columnGap: 40, ...style }}
    >
      {paragraphs.map((p, i) => (
        <p key={i} className={i === 0 && columns > 1 ? "pub-drop" : undefined}>
          {p}
        </p>
      ))}
    </div>
  );
}

function Takeaway({ text, style }: { text: string; style?: CSSProperties }) {
  return (
    <div
      style={{
        borderLeft: "10px solid var(--accent)",
        background: "#EFE4D4",
        padding: "26px 34px",
        display: "flex",
        gap: 22,
        alignItems: "flex-start",
        ...style,
      }}
    >
      <span className="pub-condensed" style={{ fontSize: 22, letterSpacing: "0.16em", color: "var(--accent)", paddingTop: 6, flexShrink: 0 }}>
        Takeaway
      </span>
      <span style={{ fontSize: 28, lineHeight: 1.3, fontWeight: 600 }}>{text}</span>
    </div>
  );
}

type Slots = Record<string, ImageSlotState>;

function Slot({
  slot,
  label,
  images,
  ctx,
  style,
  alt,
}: {
  slot: string;
  label: string;
  images: Slots;
  ctx: RenderCtx;
  style?: CSSProperties;
  alt?: string;
}) {
  const st = images[slot];
  if (!st || st.assetId == null) {
    return (
      <div
        className="pub-img"
        style={{
          ...style,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: "1.5px dashed rgba(21,23,25,0.35)",
          background: "transparent",
        }}
      >
        <span className="eyebrow" style={{ textAlign: "center", padding: 16 }}>
          {label}
        </span>
      </div>
    );
  }
  const kind = ctx.assetKinds[st.assetId] ?? "photo";
  const blend = kind === "illustration" || kind === "diagram";
  return (
    <div
      className={`pub-img ${blend && !st.fit ? "paper-blend" : ""}`}
      style={{ ...style, ...(st.fit ? { background: BRAND.paper, isolation: "isolate" } : {}) }}
    >
      <img
        src={assetUrl(st.assetId)}
        alt={alt ?? st.caption ?? label}
        style={{
          objectFit: st.fit,
          mixBlendMode: st.fit && blend ? "darken" : undefined,
          objectPosition: `${st.crop.x}% ${st.crop.y}%`,
          transform: `scale(${st.crop.zoom})`,
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Technical boundary diagram (ink lines, one accent node)              */
/* ------------------------------------------------------------------ */

function wrapLabel(s: string, max = 22): string[] {
  const words = s.split(/\s+/);
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > max && cur) {
      out.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) out.push(cur);
  return out.slice(0, 2);
}

export function DiagramFigure({ diagram, accentHex }: { diagram: DiagramSpec; accentHex: string }) {
  const W = 620;
  const rowH = 80;
  const gap = 22;
  const leftW = 236;
  const bx = 300;
  const top = 92;
  const n = Math.max(diagram.outside.length, diagram.inside.length, 1);
  const contentH = n * rowH + (n - 1) * gap;
  const H = top + contentH + 36;
  const rowY = (i: number) => top + i * (rowH + gap);

  const Label = ({ lines, x, y, w, h, color }: { lines: string[]; x: number; y: number; w: number; h: number; color: string }) => {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const lineH = 26;
    const startY = cy - ((lines.length - 1) * lineH) / 2 + 8;
    return (
      <text x={cx} y={startY} textAnchor="middle" fontSize={22} fontWeight={600} fill={color} fontFamily="MQ Sans, Open Sans, sans-serif">
        {lines.map((l, i) => (
          <tspan key={i} x={cx} dy={i === 0 ? 0 : lineH}>
            {l}
          </tspan>
        ))}
      </text>
    );
  };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", overflow: "visible" }}>
      <defs>
        <marker id="mq-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill={BRAND.ink} />
        </marker>
      </defs>
      {/* column headers */}
      <text x={0} y={44} fontSize={18} letterSpacing={3} fill="#24292F" fontFamily="MQ Sans, Open Sans, sans-serif" fontWeight={700}>
        OUTSIDE · RENTED
      </text>
      <text x={bx + 24} y={44} fontSize={18} letterSpacing={3} fill={accentHex} fontFamily="MQ Sans, Open Sans, sans-serif" fontWeight={700}>
        {diagram.boundary.toUpperCase()}
      </text>

      {/* boundary */}
      <rect x={bx} y={60} width={W - bx - 4} height={H - 60 - 4} fill="none" stroke={BRAND.ink} strokeWidth={3} />

      {diagram.outside.map((label, i) => {
        const y = rowY(i);
        const cy = y + rowH / 2;
        return (
          <g key={`o-${i}`}>
            <rect x={0} y={y} width={leftW} height={rowH} fill="none" stroke="#24292F" strokeWidth={2} strokeDasharray="7 6" />
            <Label lines={wrapLabel(label)} x={0} y={y} w={leftW} h={rowH} color="#24292F" />
            <line x1={leftW + 10} y1={cy} x2={bx - 6} y2={cy} stroke="#7b8087" strokeWidth={2} strokeDasharray="4 6" markerEnd="url(#mq-arrow)" />
          </g>
        );
      })}

      {diagram.inside.map((label, i) => {
        const y = rowY(i);
        const isAccent = i === 0;
        const x = bx + 40;
        const w = W - bx - 4 - 80;
        return (
          <g key={`i-${i}`}>
            <rect
              x={x}
              y={y}
              width={w}
              height={rowH}
              fill={isAccent ? accentHex : BRAND.paper}
              stroke={isAccent ? accentHex : BRAND.ink}
              strokeWidth={2.5}
            />
            <Label lines={wrapLabel(label, 24)} x={x} y={y} w={w} h={rowH} color={isAccent ? "#FFFFFF" : BRAND.ink} />
          </g>
        );
      })}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The seven fixed compositions                                        */
/* ------------------------------------------------------------------ */

function BoldCover({ page, ctx }: { page: PageView; ctx: RenderCtx }) {
  const c = page.content;
  return (
    <Frame page={page} ctx={ctx}>
      <Kicker>{c.kicker ?? "Editorial series"}</Kicker>
      <Headline text={c.headline} highlight={c.highlight} max={176} />
      <Slot
        slot="art"
        label="Cover illustration"
        images={page.images}
        ctx={ctx}
        style={{ flex: 1, minHeight: 360, margin: "28px -18px 24px -18px" }}
      />
      <Deck style={{ fontSize: 34, maxWidth: 860 }}>{c.deck}</Deck>
      {c.supporting && (
        <p className="pub-serif" style={{ margin: "14px 0 0 0", fontSize: 36, lineHeight: 1.2 }}>
          {c.supporting}
        </p>
      )}
    </Frame>
  );
}

function TwoColumn({ page, ctx }: { page: PageView; ctx: RenderCtx }) {
  const c = page.content;
  return (
    <Frame page={page} ctx={ctx}>
      <Kicker>{c.kicker}</Kicker>
      <Headline text={c.headline} highlight={c.highlight} max={118} />
      <Deck style={{ marginTop: 22, fontSize: 30 }}>{c.deck}</Deck>
      <div className="pub-rule" style={{ marginTop: 30 }} />
      <div style={{ flex: 1, minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column", paddingTop: 30 }}>
        <div style={{ columnCount: 2, columnGap: 40, columnFill: "balance", overflow: "hidden" }}>
          <div style={{ breakInside: "avoid", marginBottom: 26 }}>
            <Slot slot="inset" label="Inset image" images={page.images} ctx={ctx} style={{ width: "100%", height: 150 }} />
            {page.images.inset?.caption && (
              <p style={{ fontSize: 17, margin: "10px 0 0", letterSpacing: "0.04em", color: "#4a4f55" }}>{page.images.inset.caption}</p>
            )}
          </div>
          <Body paragraphs={c.body} size={22} />
          {c.pullQuote && (
            <div style={{ breakInside: "avoid", margin: "30px 0", borderTop: "1.5px solid var(--ink)", borderBottom: "1.5px solid var(--ink)", padding: "26px 0" }}>
              <p className="pub-serif" style={{ margin: 0, fontSize: 38, lineHeight: 1.12, color: BRAND.ink }}>
                <span style={{ color: "var(--accent)" }}>“</span>
                {c.pullQuote}
                <span style={{ color: "var(--accent)" }}>”</span>
              </p>
              {c.pullQuoteBy && (
                <p className="pub-condensed" style={{ margin: "14px 0 0", fontSize: 19, letterSpacing: "0.14em" }}>
                  {c.pullQuoteBy}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      {c.takeaway && <Takeaway text={c.takeaway} style={{ marginTop: 26 }} />}
    </Frame>
  );
}

function FeatureImage({ page, ctx }: { page: PageView; ctx: RenderCtx }) {
  const c = page.content;
  return (
    <Frame page={page} ctx={ctx}>
      <Slot slot="hero" label="Feature image" images={page.images} ctx={ctx} style={{ flex: "0 0 auto", height: 460, margin: "0 -4px" }} />
      {page.images.hero?.caption && (
        <p style={{ fontSize: 18, margin: "12px 0 0", letterSpacing: "0.04em", color: "#4a4f55" }}>{page.images.hero.caption}</p>
      )}
      <div style={{ marginTop: 40 }}>
        <Kicker>{c.kicker}</Kicker>
        <Headline text={c.headline} highlight={c.highlight} max={112} />
      </div>
      <Deck style={{ marginTop: 20, maxWidth: 880, fontSize: 30 }}>{c.deck}</Deck>
      <Body paragraphs={c.body} size={27} style={{ marginTop: 24, maxWidth: 860 }} />
      {c.takeaway && <Takeaway text={c.takeaway} style={{ marginTop: "auto" }} />}
    </Frame>
  );
}

function TechnicalDiagram({ page, ctx }: { page: PageView; ctx: RenderCtx }) {
  const c = page.content;
  const hasFigure = page.images.figure?.assetId != null;
  return (
    <Frame page={page} ctx={ctx}>
      <Kicker>{c.kicker}</Kicker>
      <Headline text={c.headline} highlight={c.highlight} max={100} />
      <Deck style={{ marginTop: 20, fontSize: 28 }}>{c.deck}</Deck>
      <div className="pub-rule" style={{ marginTop: 24 }} />
      <div style={{ display: "flex", gap: 40, flex: 1, minHeight: 0, paddingTop: 28 }}>
        <div style={{ width: 380, flexShrink: 0 }}>
          <Body paragraphs={c.body} size={22} />
        </div>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
          {hasFigure ? (
            <Slot slot="figure" label="Screenshot" images={page.images} ctx={ctx} style={{ flex: 1, minHeight: 0, border: "1px solid rgba(21,23,25,.25)" }} />
          ) : c.diagram ? (
            <div style={{ border: "1px solid rgba(21,23,25,0.2)", padding: "18px 14px 10px", background: "#FBF8F2" }}>
              <DiagramFigure diagram={c.diagram} accentHex={ACCENTS[page.accent].hex} />
            </div>
          ) : (
            <Slot slot="figure" label="Diagram or screenshot" images={page.images} ctx={ctx} style={{ flex: 1, minHeight: 0 }} />
          )}
          {c.figureLabel && (
            <p className="pub-condensed" style={{ margin: "14px 0 0", fontSize: 19, letterSpacing: "0.1em" }}>
              <span style={{ color: "var(--accent)" }}>Fig. 1</span> — {c.figureLabel}
            </p>
          )}
        </div>
      </div>
      {c.takeaway && <Takeaway text={c.takeaway} style={{ marginTop: 30 }} />}
    </Frame>
  );
}

function PullQuote({ page, ctx }: { page: PageView; ctx: RenderCtx }) {
  const c = page.content;
  const hasInset = page.images.inset?.assetId != null;
  return (
    <Frame page={page} ctx={ctx}>
      <Kicker>{c.kicker}</Kicker>
      <Headline text={c.headline} highlight={c.highlight} max={100} />
      <div style={{ marginTop: 34, borderTop: "1.5px solid var(--ink)", paddingTop: 32 }}>
        <p className="pub-serif" style={{ margin: 0, fontSize: 80, lineHeight: 1.04, letterSpacing: "-0.01em" }}>
          <span style={{ color: "var(--accent)" }}>“</span>
          {c.pullQuote ?? "A pull quote goes here."}
          <span style={{ color: "var(--accent)" }}>”</span>
        </p>
        {c.pullQuoteBy && (
          <p className="pub-condensed" style={{ margin: "26px 0 0", fontSize: 22, letterSpacing: "0.14em" }}>
            {c.pullQuoteBy}
          </p>
        )}
      </div>
      <div style={{ display: "flex", gap: 40, marginTop: 44, flex: 1, minHeight: 0 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Body paragraphs={c.body} size={27} />
        </div>
        {hasInset && <Slot slot="inset" label="Inset" images={page.images} ctx={ctx} style={{ width: 340, flexShrink: 0 }} />}
      </div>
      {c.takeaway && <Takeaway text={c.takeaway} style={{ marginTop: 30 }} />}
    </Frame>
  );
}

function FieldReport({ page, ctx }: { page: PageView; ctx: RenderCtx }) {
  const c = page.content;
  const m = c.meta ?? {};
  return (
    <Frame page={page} ctx={ctx}>
      <div
        className="pub-condensed"
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 20,
          letterSpacing: "0.14em",
          borderTop: "1.5px solid var(--ink)",
          borderBottom: "1px solid var(--ink)",
          padding: "12px 0",
          marginBottom: 22,
          flexShrink: 0,
        }}
      >
        <span style={{ color: "var(--accent)" }}>Field report{m.reportNo ? ` ${m.reportNo}` : ""}</span>
        <span>{m.location ?? "Location"}</span>
        <span>{m.date ?? "Date"}</span>
      </div>
      <Slot slot="main" label="Main photograph" images={page.images} ctx={ctx} style={{ flex: "0 0 auto", height: 400 }} />
      <div style={{ display: "flex", gap: 20, marginTop: 20, flexShrink: 0 }}>
        <div style={{ flex: 1 }}>
          <Slot slot="detailA" label="Detail A" images={page.images} ctx={ctx} style={{ height: 210 }} />
        </div>
        <div style={{ flex: 1 }}>
          <Slot slot="detailB" label="Detail B" images={page.images} ctx={ctx} style={{ height: 210 }} />
        </div>
      </div>
      <div style={{ marginTop: 34 }}>
        <Kicker>{c.kicker}</Kicker>
        <Headline text={c.headline} highlight={c.highlight} max={100} />
      </div>
      <Deck style={{ marginTop: 18, fontSize: 34 }}>{c.deck}</Deck>
      <Body paragraphs={c.body} size={26} style={{ marginTop: 18 }} />
      {c.takeaway && <Takeaway text={c.takeaway} style={{ marginTop: "auto" }} />}
    </Frame>
  );
}

function Closing({ page, ctx }: { page: PageView; ctx: RenderCtx }) {
  const c = page.content;
  return (
    <Frame page={page} ctx={ctx}>
      <Kicker>{c.kicker}</Kicker>
      <Headline text={c.headline} highlight={c.highlight} max={130} />
      <Slot slot="art" label="Closing illustration" images={page.images} ctx={ctx} style={{ flex: 1, minHeight: 110, margin: "22px -10px 18px -10px" }} />
      {c.supporting && (
        <p className="pub-serif" style={{ margin: "0 0 18px", fontSize: 42, lineHeight: 1.2 }}>
          {c.supporting}
        </p>
      )}
      <Body paragraphs={c.body} size={25} style={{ maxWidth: 860 }} />
      <div style={{ marginTop: 30, background: BRAND.ink, color: BRAND.paper, padding: "24px 40px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 30 }}>
        <div>
          <div className="pub-condensed" style={{ fontSize: 50, lineHeight: 1, letterSpacing: "0.005em" }}>
            {c.cta ?? "Start a conversation"}
          </div>
          {c.ctaNote && <div style={{ marginTop: 10, fontSize: 22, color: BRAND.sand }}>{c.ctaNote}</div>}
        </div>
        <div style={{ width: 56, height: 6, background: "var(--accent)", flexShrink: 0 }} />
      </div>
      <div style={{ marginTop: 26, display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ fontSize: 26, lineHeight: 1.5 }}>
          <div className="pub-condensed" style={{ fontSize: 30, letterSpacing: "0.02em" }}>{DEFAULT_CONTACT.website}</div>
          <div style={{ color: BRAND.slate }}>{DEFAULT_CONTACT.email}</div>
        </div>
        {ctx.logoUrl ? (
          <img src={ctx.logoUrl} alt="MerQato Digital" style={{ height: 58, width: "auto" }} />
        ) : (
          <div className="pub-condensed" style={{ fontSize: 22, letterSpacing: "0.2em", textAlign: "right" }}>
            MerQato Digital
            <br />
            <span style={{ color: "var(--accent)", fontSize: 16 }}>Rooted in Palawan. Built to work anywhere.</span>
          </div>
        )}
      </div>
    </Frame>
  );
}

const TEMPLATE_RENDERERS: Record<string, (p: { page: PageView; ctx: RenderCtx }) => ReactNode> = {
  "bold-cover": BoldCover,
  "two-column": TwoColumn,
  "feature-image": FeatureImage,
  "technical-diagram": TechnicalDiagram,
  "pull-quote": PullQuote,
  "field-report": FieldReport,
  closing: Closing,
};

export function PublicationPage({ page, ctx }: { page: PageView; ctx: RenderCtx }) {
  const Renderer = TEMPLATE_RENDERERS[page.templateId] ?? TwoColumn;
  return <Renderer page={page} ctx={ctx} />;
}
