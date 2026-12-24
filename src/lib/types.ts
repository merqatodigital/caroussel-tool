export type PageRole = "cover" | "problem" | "work" | "outlook";
export type AccentKey = "crimson" | "ochre" | "ink";
export type FormatKey = "instagram" | "facebook" | "tiktok";
export type PublicationStatus = "draft" | "in_review" | "approved";

export type CropState = { x: number; y: number; zoom: number };

export type ImageSlotState = {
  assetId: number | null;
  // Legacy slots have no fit value and retain their original crop and blend.
  fit?: "contain" | "cover";
  crop: CropState;
  caption?: string;
};

export type DiagramSpec = {
  boundary: string; // label for the owned boundary, e.g. "Owned by the business"
  outside: string[]; // third-party services (grey, dashed)
  inside: string[]; // systems the business controls (ink, solid)
};

export type PageContent = {
  kicker?: string; // small label above headline
  headline: string; // "\n" allowed for deliberate line breaks
  highlight?: string; // a word or phrase from the headline set in the accent colour
  deck?: string; // short subheading
  body: string[]; // paragraphs
  supporting?: string; // serif italic accent line (cover / closing)
  pullQuote?: string;
  pullQuoteBy?: string;
  takeaway?: string;
  facts?: { value: string; label: string }[];
  figureLabel?: string; // e.g. "Fig. 1 — Concept diagram, not a deployed system"
  caption?: string;
  diagram?: DiagramSpec;
  cta?: string;
  ctaNote?: string;
  meta?: { location?: string; date?: string; reportNo?: string };
  visualBrief?: string; // agent's suggestion for the visual to commission or upload
};

export type PublicationMeta = {
  socialCaption: string;
  hashtags: string;
  websiteLink: string;
  seriesNote?: string;
  generatedBy?: "model" | "draft" | "demo" | "manual";
  modelNote?: string;
  writingModel?: string;
  placeholdersNeeded?: string[];
};

export type PageView = {
  id: number;
  publicationId: number;
  position: number;
  role: PageRole;
  templateId: string;
  accent: AccentKey;
  content: PageContent;
  images: Record<string, ImageSlotState>;
};

export type PublicationView = {
  id: number;
  title: string;
  subtitle: string;
  series: string;
  issueNumber: number;
  issueDate: string;
  brief: string;
  status: PublicationStatus;
  format: FormatKey;
  meta: PublicationMeta;
  createdAt: string;
  updatedAt: string;
  pages: PageView[];
};

export type AssetView = {
  id: number;
  name: string;
  studioKey: string | null;
  source: "studio" | "upload" | "ink";
  saved: boolean;
  subject: string;
  kind: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  description: string;
  credit: string;
  createdAt: string;
};
