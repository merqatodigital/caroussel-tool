import {
  boolean,
  customType,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  primaryKey,
} from "drizzle-orm/pg-core";
import type { PageContent, ImageSlotState, PublicationMeta } from "@/lib/types";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const publications = pgTable("publications", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  series: text("series").notNull().default("merqato-journal"),
  issueNumber: integer("issue_number").notNull().default(1),
  issueDate: text("issue_date").notNull().default(""),
  brief: text("brief").notNull().default(""),
  status: text("status").notNull().default("draft"), // draft | in_review | approved
  format: text("format").notNull().default("instagram"), // instagram | facebook | tiktok
  meta: jsonb("meta").$type<PublicationMeta>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const pages = pgTable("pages", {
  id: serial("id").primaryKey(),
  publicationId: integer("publication_id")
    .notNull()
    .references(() => publications.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  role: text("role").notNull(), // cover | problem | work | outlook
  templateId: text("template_id").notNull(),
  accent: text("accent").notNull().default("crimson"),
  content: jsonb("content").$type<PageContent>().notNull(),
  images: jsonb("images").$type<Record<string, ImageSlotState>>().notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const assets = pgTable("assets", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  // Only the bundled plates have a studio key. Multiple uploads may have the same name.
  studioKey: text("studio_key").unique(),
  source: text("source").$type<"studio" | "upload" | "ink">().notNull().default("upload"),
  subject: text("subject").notNull().default(""),
  saved: boolean("saved").notNull().default(false),
  kind: text("kind").notNull().default("photo"), // photo | screenshot | illustration | diagram | logo
  mimeType: text("mime_type").notNull(),
  width: integer("width").notNull().default(0),
  height: integer("height").notNull().default(0),
  sizeBytes: integer("size_bytes").notNull().default(0),
  description: text("description").notNull().default(""),
  credit: text("credit").notNull().default(""),
  data: bytea("data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const settings = pgTable(
  "settings",
  {
    key: text("key").notNull(),
    value: jsonb("value").$type<Record<string, unknown>>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.key] })],
);

export const exportHistory = pgTable("export_history", {
  id: serial("id").primaryKey(),
  publicationId: integer("publication_id").references(() => publications.id, {
    onDelete: "set null",
  }),
  publicationTitle: text("publication_title").notNull(),
  format: text("format").notNull(),
  kind: text("kind").notNull(), // png-set | zip | pdf | caption
  fileName: text("file_name").notNull(),
  pageCount: integer("page_count").notNull().default(0),
  width: integer("width").notNull().default(0),
  height: integer("height").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
