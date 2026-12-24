import type { AssetView, ImageSlotState } from "@/lib/types";

export const KINDS = {
  illustration: "Illustration",
  photo: "Photograph",
  screenshot: "Screenshot",
  diagram: "Diagram",
  logo: "Logo",
} as const;
export const SUBJECTS = ["Palawan", "Hospitality", "Technology", "Craft & print"] as const;
export const IMAGE_TYPES = "image/png,image/jpeg,image/webp,image/gif";
export const FILE_LIMIT = 12 * 1024 * 1024;
export const kindLabel = (kind: string) => KINDS[kind as keyof typeof KINDS] || "Image";
export const isKind = (kind: string) => Object.hasOwn(KINDS, kind);
export const subjectValue = (s: string) => SUBJECTS.find((subject) => subject === s) ?? "";

export type Plate = {
  key: string;
  title: string;
  subject: (typeof SUBJECTS)[number];
  description: string;
  keywords: string;
  legacyName?: string;
};

// Order is intentional: feature illustrations first, followed by small editorial
// spots, then the reference issue. Existing page references always use the DB id.
export const PLATES: Plate[] = [
  {
    key: "coastal-notebook", title: "The coastal notebook", subject: "Palawan",
    description: "A ribbon leaves a field notebook and traces the coast between Palawan’s limestone cliffs.",
    keywords: "journal book island sea storytelling editorial route tourism field notes planning ideas",
  },
  {
    key: "woodworker", title: "The woodworker", subject: "Craft & print",
    description: "A carpenter guides a hand plane through timber. A crimson pencil marks the workbench.",
    keywords: "craftsmanship tools artisan shavings handmade making business hands construction built in Palawan",
  },
  {
    key: "guardian", title: "The guardian", subject: "Technology",
    description: "A watchful cobra guards a key tied with a crimson ribbon. A study in access and ownership.",
    keywords: "snake privacy security protect your data encryption lock digital infrastructure",
  },
  {
    key: "banca", title: "The island crossing", subject: "Palawan",
    description: "A traditional banca with a red canopy rests beneath the karst cliffs of a sheltered lagoon.",
    keywords: "outrigger boat travel sea tourism tour operators transport beach coast philippines island hopping field notes",
  },
  {
    key: "coffee", title: "The morning brew", subject: "Hospitality",
    description: "A stovetop moka pot, a small red cup and a few stray beans before the café opens.",
    keywords: "espresso coffee restaurant cafe service food beverage daily small business",
  },
  {
    key: "server", title: "The private server", subject: "Technology",
    description: "A single network cable loops from a stack of servers, its other end waiting for a connection.",
    keywords: "self hosted hosting Ethernet internet data digital brief infrastructure hardware cloud storage",
  },
  {
    key: "compass", title: "A sense of direction", subject: "Palawan",
    description: "A pocket compass rests on the contour lines of a folded map. One route is marked in crimson.",
    keywords: "tour travel guide chart navigation geography island strategy planning field notes",
  },
  {
    key: "camera", title: "Behind the lens", subject: "Craft & print",
    description: "A film camera, a loop of 35 mm negatives and a crimson wrist strap.",
    keywords: "photography photo documentation media recording journalism reporting field notes",
  },
  {
    key: "reception", title: "At the front desk", subject: "Hospitality",
    description: "A polished service bell and a room key with a crimson fob, ready for the next arrival.",
    keywords: "reception bookings hotel check in check out guest tourism reservations resort travel",
  },
  {
    key: "clockwork", title: "Working in sync", subject: "Technology",
    description: "Steel gears mesh around one crimson cog. A small part connects the whole mechanism.",
    keywords: "clockwork automation software integration operations business systems digital brief tools workflow",
  },
  {
    key: "correspondence", title: "Private correspondence", subject: "Craft & print",
    description: "A bundle of letters, a fountain pen and a single wax seal.",
    keywords: "envelope print privacy email inbox communication messages customer contact stationery writing newsletter",
  },
  {
    key: "typewriter", title: "The first draft", subject: "Craft & print",
    description: "A mechanical typewriter awaits its first line, with a crimson ribbon and one red key.",
    keywords: "journal writing publishing editorial print tools stories copy communication news",
  },
  {
    key: "field-art", title: "The kitchen ledger", subject: "Hospitality", legacyName: "Field — kitchen counter notebook",
    description: "An open ledger on the counter of a seaside kitchen.", keywords: "cafe restaurant receipt field notes food business service order notebook",
  },
  {
    key: "cover-art", title: "The island server", subject: "Technology", legacyName: "Cover — server, padlock and palms",
    description: "A locked server cabinet among palms on the coast.", keywords: "infrastructure data digital security hosting self-hosted privacy cover",
  },
  {
    key: "closing-art", title: "The last key", subject: "Palawan", legacyName: "Closing — house on stilts and key",
    description: "A single key on the post of a house on stilts, above a quiet bay.", keywords: "resort field notes sea shelter island closing ownership hotel hospitality",
  },
  {
    key: "problem-art", title: "Tangled connections", subject: "Technology", legacyName: "Problem — tangled connections",
    description: "Cloud services and cables converge on a small property by the water.", keywords: "connectivity third party cloud software online services SaaS network diagram bookings systems",
  },
];

export const plateFor = (asset: AssetView) => PLATES.find((p) => p.key === asset.studioKey);
export const imageUrl = (a: AssetView) => `/api/assets/${a.id}`;
export const previewUrl = (a: AssetView) => a.studioKey ? `/plates/thumbs/${a.studioKey}.webp` : `${imageUrl(a)}?preview=1`;
export const dimensions = (a: AssetView) => `${a.width} × ${a.height}`;
export function downloadName(a: Pick<AssetView, "name" | "mimeType">) {
  // Leave room for a ZIP position prefix and the extension on all filesystems.
  const clean = a.name.normalize("NFC").toLowerCase().replace(/[^\p{L}\d_-]+/gu, "-").replace(/^-+|-+$/g, "");
  let stem = "";
  let bytes = 0;
  for (const ch of clean) {
    bytes += new TextEncoder().encode(ch).length;
    if (bytes > 160) break;
    stem += ch;
  }
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(stem)) stem = `artwork-${stem}`;
  const ext = a.mimeType === "image/jpeg" ? "jpg" : a.mimeType.split("/")[1];
  return `${stem || "artwork"}.${ext}`;
}

export const artworkDownload = (asset: AssetView) => `${imageUrl(asset)}?download=1`;
export function originalUrl(asset: AssetView) {
  const plate = plateFor(asset);
  return plate ? `/${plate.legacyName ? "demo" : "plates"}/${plate.key}.png` : imageUrl(asset);
}

function normalise(s: string) {
  return s.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function matchesArtwork(asset: AssetView, query: string) {
  if (!query.trim()) return true;
  const entry = plateFor(asset);
  const index = normalise([asset.name, kindLabel(asset.kind), asset.subject, asset.description, asset.credit, entry?.keywords, entry?.legacyName, asset.source === "ink" ? "photo to ink" : ""].join(" "));
  return normalise(query.trim()).split(/\s+/).every((word) => index.includes(word));
}

export function freshSlot(asset: AssetView): ImageSlotState {
  return { assetId: asset.id, fit: asset.kind === "photo" ? "cover" : "contain", crop: { x: 50, y: 50, zoom: 1 } };
}
