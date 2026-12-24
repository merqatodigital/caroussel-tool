import { and, desc, eq, asc } from "drizzle-orm";
import { db } from "@/db";
import { publications, pages, assets, settings, exportHistory } from "@/db/schema";
import type {
  AssetView,
  AccentKey,
  CropState,
  FormatKey,
  ImageSlotState,
  PageContent,
  PageRole,
  PageView,
  PublicationMeta,
  PublicationStatus,
  PublicationView,
} from "@/lib/types";
import { PAGE_ROLES, templateById, seriesBySlug } from "@/lib/brand";
import { ensureCollection } from "@/lib/collection";
import { PLATES } from "@/lib/artwork";

export const DEFAULT_CROP: CropState = { x: 50, y: 50, zoom: 1 };

export type DraftPage = {
  role: PageRole;
  templateId: string;
  accent: AccentKey;
  content: PageContent;
};

export type DraftPublication = {
  title: string;
  subtitle: string;
  series: string;
  issueNumber: number;
  issueDate: string;
  meta: PublicationMeta;
  pages: DraftPage[];
  images?: Partial<Record<PageRole, Record<string, ImageSlotState>>>;
};

/* ---------------- Publications ---------------- */

function toPageView(row: typeof pages.$inferSelect): PageView {
  return {
    id: row.id,
    publicationId: row.publicationId,
    position: row.position,
    role: row.role as PageRole,
    templateId: row.templateId,
    accent: row.accent as AccentKey,
    content: row.content,
    images: row.images ?? {},
  };
}

function toPublicationView(row: typeof publications.$inferSelect, pageRows: (typeof pages.$inferSelect)[]): PublicationView {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    series: row.series,
    issueNumber: row.issueNumber,
    issueDate: row.issueDate,
    brief: row.brief,
    status: row.status as PublicationStatus,
    format: row.format as FormatKey,
    meta: row.meta,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    pages: pageRows.map(toPageView).sort((a, b) => a.position - b.position),
  };
}

export async function listPublications() {
  const rows = await db.select().from(publications).orderBy(desc(publications.updatedAt));
  const allPages = rows.length
    ? await db.select().from(pages).orderBy(asc(pages.position))
    : [];
  return rows.map((r) => toPublicationView(r, allPages.filter((p) => p.publicationId === r.id)));
}

export async function getPublication(id: number): Promise<PublicationView | null> {
  const [row] = await db.select().from(publications).where(eq(publications.id, id));
  if (!row) return null;
  const pageRows = await db.select().from(pages).where(eq(pages.publicationId, id)).orderBy(asc(pages.position));
  return toPublicationView(row, pageRows);
}

export async function createPublicationFromDraft(draft: DraftPublication, brief: string, format: FormatKey = "instagram") {
  const [pub] = await db
    .insert(publications)
    .values({
      title: draft.title,
      subtitle: draft.subtitle,
      series: draft.series,
      issueNumber: draft.issueNumber,
      issueDate: draft.issueDate,
      brief,
      status: "draft",
      format,
      meta: draft.meta,
    })
    .returning();
  await db.insert(pages).values(
    draft.pages.map((p, i) => ({
      publicationId: pub.id,
      position: i + 1,
      role: p.role,
      templateId: p.templateId,
      accent: p.accent,
      content: p.content,
      images: draft.images?.[p.role] ?? {},
    })),
  );
  return getPublication(pub.id);
}

export async function updatePublication(
  id: number,
  patch: Partial<{
    title: string;
    subtitle: string;
    series: string;
    issueNumber: number;
    issueDate: string;
    status: PublicationStatus;
    format: FormatKey;
    meta: PublicationMeta;
  }>,
) {
  await db
    .update(publications)
    .set({ ...patch, ...(patch.meta ? { status: "draft" } : {}), updatedAt: new Date() })
    .where(eq(publications.id, id));
  return getPublication(id);
}

export async function deletePublication(id: number) {
  await db.delete(publications).where(eq(publications.id, id));
}

export async function updatePage(
  pageId: number,
  patch: Partial<{ templateId: string; accent: AccentKey; content: PageContent; images: Record<string, ImageSlotState> }>,
) {
  const [row] = await db
    .update(pages)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(pages.id, pageId))
    .returning();
  if (!row) return null;
  // New artwork and editorial copy both require a fresh human proof.
  await db.update(publications).set({ updatedAt: new Date(), ...(patch.images || patch.content ? { status: "draft" } : {}) })
    .where(eq(publications.id, row.publicationId));
  return toPageView(row);
}

export async function reorderPages(publicationId: number, orderedPageIds: number[]) {
  for (let i = 0; i < orderedPageIds.length; i++) {
    await db
      .update(pages)
      .set({ position: i + 1 })
      .where(and(eq(pages.id, orderedPageIds[i]), eq(pages.publicationId, publicationId)));
  }
  return getPublication(publicationId);
}

/* ---------------- Assets (binary stored in Postgres) ---------------- */

const assetColumns = {
  id: assets.id,
  name: assets.name,
  studioKey: assets.studioKey,
  subject: assets.subject,
  source: assets.source,
  saved: assets.saved,
  kind: assets.kind,
  mimeType: assets.mimeType,
  width: assets.width,
  height: assets.height,
  sizeBytes: assets.sizeBytes,
  description: assets.description,
  credit: assets.credit,
  createdAt: assets.createdAt,
};

function toAssetView(row: Omit<typeof assets.$inferSelect, "data">): AssetView {
  const plate = PLATES.find((entry) => entry.key === row.studioKey);
  return {
    ...row,
    name: plate?.title ?? row.name,
    description: plate?.description ?? row.description,
    createdAt: row.createdAt.toISOString(),
  };
}

const plateOrder = (a: AssetView) => a.studioKey ? PLATES.findIndex((p) => p.key === a.studioKey) : -1;

export async function listAssets(kind?: string) {
  await ensureCollection();
  const rows = await db.select(assetColumns).from(assets)
    .where(kind ? eq(assets.kind, kind) : undefined)
    .orderBy(desc(assets.createdAt), desc(assets.id));
  return rows.map(toAssetView).sort((a, b) => plateOrder(a) - plateOrder(b));
}

export async function getAssetKinds() {
  const rows = await db.select({ id: assets.id, kind: assets.kind }).from(assets);
  return Object.fromEntries(rows.map((r) => [r.id, r.kind])) as Record<number, string>;
}

export async function getAssetBinary(id: number) {
  const [row] = await db.select({ data: assets.data, mimeType: assets.mimeType, name: assets.name, studioKey: assets.studioKey })
    .from(assets).where(eq(assets.id, id));
  if (!row) return null;
  return { ...row, name: PLATES.find((plate) => plate.key === row.studioKey)?.title ?? row.name };
}

export async function getAssetView(id: number) {
  const [row] = await db.select(assetColumns).from(assets).where(eq(assets.id, id));
  return row ? toAssetView(row) : null;
}

export async function findExistingAsset(data: Buffer, kind: string) {
  const [row] = await db.select(assetColumns).from(assets).where(and(
    eq(assets.sizeBytes, data.length), eq(assets.kind, kind), eq(assets.data, data),
  )).limit(1);
  return row ? toAssetView(row) : null;
}

export async function createAsset(input: {
  name: string;
  kind: string;
  mimeType: string;
  data: Buffer;
  width: number;
  height: number;
  description?: string;
  credit?: string;
  subject?: string;
  source?: "ink" | "upload";
}) {
  const [row] = await db
    .insert(assets)
    .values({ ...input, sizeBytes: input.data.byteLength })
    .returning(assetColumns);
  return toAssetView(row);
}

export type AssetPatch = Partial<Pick<AssetView, "name" | "kind" | "description" | "credit" | "subject" | "saved">>;

export async function updateAsset(id: number, patch: AssetPatch) {
  const [row] = await db.update(assets).set(patch).where(eq(assets.id, id)).returning(assetColumns);
  return row ? toAssetView(row) : null;
}

export async function deleteAsset(id: number) {
  const current = await getAssetView(id);
  if (!current) return { status: 404, error: "This item no longer exists." };
  if (current.studioKey) return { status: 409, error: "The studio collection is read-only." };
  const brand = await getSetting<{ logoAssetId: number | null }>("brand", { logoAssetId: null });
  if (brand.logoAssetId === id) return { status: 409, error: "Remove the active logo in Brand Settings first." };
  const refs = await db.select({ images: pages.images, title: publications.title })
    .from(pages).innerJoin(publications, eq(pages.publicationId, publications.id));
  const inUse = refs.find((p) => Object.values(p.images).some((slot) => slot?.assetId === id));
  if (inUse) return { status: 409, error: `This artwork is in “${inUse.title}”. Replace it there first.` };
  await db.delete(assets).where(eq(assets.id, id));
  return null;
}

/* ---------------- Settings ---------------- */

export async function getSetting<T extends Record<string, unknown>>(key: string, fallback: T): Promise<T> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  return row ? ({ ...fallback, ...(row.value as T) }) : fallback;
}

export async function setSetting(key: string, value: Record<string, unknown>) {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
}

/* ---------------- Export history ---------------- */

export async function recordExport(input: {
  publicationId: number | null;
  publicationTitle: string;
  format: string;
  kind: string;
  fileName: string;
  pageCount: number;
  width: number;
  height: number;
}) {
  const [row] = await db.insert(exportHistory).values(input).returning();
  return row;
}

export async function listExports() {
  return db.select().from(exportHistory).orderBy(desc(exportHistory.createdAt)).limit(200);
}

export { templateById, seriesBySlug, PAGE_ROLES };
