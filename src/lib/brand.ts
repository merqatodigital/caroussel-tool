import type { AccentKey, FormatKey, PageRole } from "@/lib/types";

// Authoritative MerQato palette (MerQato Brand Guidelines).
export const BRAND = {
  paper: "#F7F2EA",
  ink: "#151719",
  slate: "#24292F",
  crimson: "#D6001C",
  sand: "#E7CCB1",
  ochre: "#CD7C32",
} as const;

export const ACCENTS: Record<AccentKey, { label: string; hex: string; note: string }> = {
  crimson: { label: "Crimson", hex: BRAND.crimson, note: "Primary editorial emphasis" },
  ochre: { label: "Ochre", hex: BRAND.ochre, note: "Warm supporting emphasis for field and craft stories" },
  ink: { label: "Ink", hex: BRAND.ink, note: "Quiet, typographic emphasis for technical pieces" },
};

export const FORMATS: Record<
  FormatKey,
  { label: string; width: number; height: number; ratio: string; use: string; safeBottom: number }
> = {
  instagram: {
    label: "Instagram carousel",
    width: 1080,
    height: 1350,
    ratio: "4:5",
    use: "Four individual portrait carousel images, in page order.",
    safeBottom: 0,
  },
  facebook: {
    label: "Facebook multi-image",
    width: 1080,
    height: 1350,
    ratio: "4:5",
    use: "Individual images for a multi-image post, with caption and website link.",
    safeBottom: 0,
  },
  tiktok: {
    label: "TikTok photo carousel",
    width: 1080,
    height: 1920,
    ratio: "9:16",
    use: "Portrait 9:16 photo carousel. Bottom 240 px is kept clear for platform interface.",
    safeBottom: 240,
  },
};

export const SERIES: {
  slug: string;
  name: string;
  tagline: string;
  character: string;
  defaultAccent: AccentKey;
  kicker: string;
}[] = [
  {
    slug: "merqato-journal",
    name: "MerQato Journal",
    tagline: "Ideas, opinions and the future of digital business.",
    character: "Essayistic and direct. Long-form argument, strong headlines, one clear provocation per issue.",
    defaultAccent: "crimson",
    kicker: "Journal",
  },
  {
    slug: "field-notes",
    name: "Field Notes",
    tagline: "Stories from Palawan, local businesses, hospitality and tourism.",
    character: "Observational and warm. Photography and sketches lead, with ochre accents and local detail.",
    defaultAccent: "ochre",
    kicker: "Field Notes",
  },
  {
    slug: "business-after-the-website",
    name: "The Business After the Website",
    tagline: "Why a website is only one part of a modern business system.",
    character: "Practical and systemic. Diagrams of how enquiries, bookings and records connect.",
    defaultAccent: "crimson",
    kicker: "After the Website",
  },
  {
    slug: "own-your-infrastructure",
    name: "Own Your Infrastructure",
    tagline: "Data ownership, self-hosting, privacy, independent systems and digital resilience.",
    character: "Principled and technical. Ink-first pages, boundary diagrams and hard questions about who holds the data.",
    defaultAccent: "crimson",
    kicker: "Infrastructure",
  },
  {
    slug: "built-in-palawan",
    name: "Built in Palawan",
    tagline: "Real projects, products, experiments and work completed by MerQato.",
    character: "Show-the-work. Screenshots and process first, claims only where they can be verified.",
    defaultAccent: "ochre",
    kicker: "Built in Palawan",
  },
  {
    slug: "digital-brief",
    name: "Digital Brief",
    tagline: "Short, practical explanations of technology and automation for business owners.",
    character: "Plain and short. Numbered steps, one idea per page, minimal ornament.",
    defaultAccent: "ink",
    kicker: "Digital Brief",
  },
];

export const seriesBySlug = (slug: string) => SERIES.find((s) => s.slug === slug) ?? SERIES[0];

export const PAGE_ROLES: { role: PageRole; number: string; label: string; purpose: string }[] = [
  { role: "cover", number: "01", label: "The Cover", purpose: "Stop the scroll. Headline, highlight, illustration." },
  { role: "problem", number: "02", label: "The Problem", purpose: "Why the issue matters. Facts, observations, a pull quote." },
  { role: "work", number: "03", label: "The Work", purpose: "What was built or changed, how it works, and the takeaway." },
  { role: "outlook", number: "04", label: "The Outlook", purpose: "What this means, the call to action and contact details." },
];

export type TemplateId =
  | "bold-cover"
  | "two-column"
  | "feature-image"
  | "technical-diagram"
  | "pull-quote"
  | "field-report"
  | "closing";

export const TEMPLATES: {
  id: TemplateId;
  name: string;
  description: string;
  roles: PageRole[];
  slots: { id: string; label: string; hint: string }[];
  fields: string[];
  rules: string[];
}[] = [
  {
    id: "bold-cover",
    name: "Bold Cover",
    description: "Large condensed headline, one illustration, issue details. Built to stand alone in a feed.",
    roles: ["cover"],
    slots: [{ id: "art", label: "Cover illustration", hint: "Ink illustration or photograph, portrait" }],
    fields: ["kicker", "headline", "highlight", "deck", "supporting"],
    rules: ["Headline at display size, max three lines", "Illustration fills the lower field", "Issue line and URL fixed to the foot"],
  },
  {
    id: "two-column",
    name: "Two-Column Newspaper",
    description: "Headline over two text columns with a drop cap, an inset image and a pull quote. Reads like a broadsheet.",
    roles: ["problem", "work"],
    slots: [{ id: "inset", label: "Inset image", hint: "Any orientation; placed inside column one" }],
    fields: ["kicker", "headline", "highlight", "deck", "body", "pullQuote", "pullQuoteBy", "caption"],
    rules: ["Two equal columns with 36 px gutter", "Pull quote interrupts column two", "Inset image captioned in small type"],
  },
  {
    id: "feature-image",
    name: "Large-Image Feature",
    description: "Full-width image on top, headline and body underneath. For a single strong visual.",
    roles: ["problem", "work"],
    slots: [{ id: "hero", label: "Feature image", hint: "Landscape or square, large" }],
    fields: ["kicker", "headline", "highlight", "deck", "body", "takeaway", "caption"],
    rules: ["Image occupies top 52% of the page", "Single-column body beneath the headline", "Takeaway box uses the accent rule"],
  },
  {
    id: "technical-diagram",
    name: "Technical Diagram",
    description: "Explanation in one column, a figure in the other: boundary diagram or uploaded screenshot.",
    roles: ["work"],
    slots: [{ id: "figure", label: "Screenshot or diagram", hint: "Optional. If empty, the built-in boundary diagram is drawn." }],
    fields: ["kicker", "headline", "highlight", "deck", "body", "diagram", "figureLabel", "caption", "takeaway"],
    rules: ["Figure labelled Fig. 1 in the house style", "Diagram uses ink lines and one accent node", "Takeaway closes the page"],
  },
  {
    id: "pull-quote",
    name: "Pull-Quote Page",
    description: "A single statement set very large, with supporting paragraphs in two columns.",
    roles: ["problem", "work", "outlook"],
    slots: [{ id: "inset", label: "Small inset", hint: "Optional, placed beside the quote" }],
    fields: ["kicker", "headline", "highlight", "pullQuote", "pullQuoteBy", "body", "takeaway"],
    rules: ["Quote is the largest type after the cover", "Quotation marks use the accent colour", "Body text never exceeds two columns"],
  },
  {
    id: "field-report",
    name: "Photographic Field Report",
    description: "Image-led page with a metadata strip, a main photograph and two detail images. For real places and people.",
    roles: ["problem", "work"],
    slots: [
      { id: "main", label: "Main photograph", hint: "Real photograph or screenshot, landscape" },
      { id: "detailA", label: "Detail A", hint: "Close-up or secondary image" },
      { id: "detailB", label: "Detail B", hint: "Close-up or secondary image" },
    ],
    fields: ["kicker", "headline", "highlight", "deck", "meta", "body", "takeaway", "caption"],
    rules: ["Metadata strip sits on the main image edge", "Details are cropped square", "Use real photography where possible"],
  },
  {
    id: "closing",
    name: "Closing Editorial",
    description: "A memorable final headline, the conclusion, a call to action and the contact block.",
    roles: ["outlook"],
    slots: [{ id: "art", label: "Closing illustration", hint: "Ink illustration, landscape or portrait" }],
    fields: ["kicker", "headline", "highlight", "body", "supporting", "cta", "ctaNote", "takeaway"],
    rules: ["Headline set in two or three lines", "Contact block fixed to the foot", "Call to action in one line"],
  },
];

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];

// Deterministic headline sizing so exports never depend on runtime measurement.
// Open Sans Condensed Bold uppercase averages roughly 0.5em per glyph.
export function fitHeadline(text: string, maxPx: number, maxWidth: number, factor = 0.5) {
  const lines = text.split("\n").map((l) => l.trim());
  const longest = Math.max(1, ...lines.map((l) => l.length));
  const fit = Math.floor(maxWidth / (longest * factor));
  return Math.max(60, Math.min(maxPx, fit));
}

export const DEFAULT_CONTACT = {
  website: "merqato.digital",
  email: "agent@merqato.digital",
};
