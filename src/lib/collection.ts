import { readFile } from "node:fs/promises";
import path from "node:path";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { assets, settings } from "@/db/schema";
import { PLATES } from "@/lib/artwork";
import { imageSize } from "@/lib/image-meta";

// One reviewed upload was part of the project at handoff. Do not mirror new
// uploads to the working tree, or turn this one into a read-only studio plate.
const COVER_MARKER = "handoff:cassette-and-compass:v1";
async function importProjectCover() {
  await db.transaction(async (tx) => {
    const [claimed] = await tx.insert(settings).values({ key: COVER_MARKER, value: { installed: true } })
      .onConflictDoNothing().returning({ key: settings.key });
    if (!claimed) return;
    const file = path.join(process.cwd(), "studio-artwork", "cassette-and-compass.jpg");
    const data = await readFile(file).catch((err: NodeJS.ErrnoException) => {
      // The owner may have omitted this illustration for a public handoff.
      if (err.code === "ENOENT") return null;
      throw err;
    });
    if (!data) return;
    const [existing] = await tx.select({ id: assets.id }).from(assets)
      .where(and(eq(assets.sizeBytes, data.length), eq(assets.data, data))).limit(1);
    if (existing) return;
    const size = imageSize(data);
    if (!size || size.mimeType !== "image/jpeg") throw new Error("Invalid project cover artwork.");
    await tx.insert(assets).values({
      name: "Cassette and compass", kind: "photo", source: "upload", subject: "Craft & print",
      description: "A cassette, a compass and a crimson ribbon on the shore.",
      data, ...size, sizeBytes: data.length,
    });
  });
}

// Collection installation is independent of the sample issue. Reuse the four
// legacy originals, including their IDs, whenever they are already present.
async function installCollection() {
  const existing = await db.select({ key: assets.studioKey }).from(assets);
  const keys = new Set(existing.map((item) => item.key));
  for (const plate of PLATES) {
    if (keys.has(plate.key)) continue;
    const dir = plate.legacyName ? "demo" : "plates";
    const data = await readFile(path.join(process.cwd(), "public", dir, `${plate.key}.png`));
    const size = imageSize(data);
    if (!size) throw new Error(`Unreadable illustration: ${plate.key}`);
    const provenance = { studioKey: plate.key, source: "studio" as const, subject: plate.subject };
    if (plate.legacyName) {
      const [original] = await db.select({ id: assets.id }).from(assets).where(and(
        isNull(assets.studioKey), eq(assets.name, plate.legacyName),
        eq(assets.credit, "MerQato Digital studio sketch"), eq(assets.data, data),
      )).limit(1);
      if (original) {
        await db.update(assets).set(provenance).where(and(eq(assets.id, original.id), isNull(assets.studioKey)));
        continue;
      }
    }
    await db.insert(assets).values({
      ...provenance, ...size, kind: "illustration", name: plate.title, sizeBytes: data.length, data,
      credit: "MerQato Digital · AI-assisted illustration", description: plate.description,
    }).onConflictDoNothing({ target: assets.studioKey });
  }
  await importProjectCover();
}

// Concurrent library and editor requests share the same work. Across processes
// the database key remains the authority. A failed attempt can be retried.
let ready: Promise<void> | undefined;
export function ensureCollection() {
  return ready ??= installCollection().catch((err) => {
    ready = undefined;
    throw err;
  });
}
