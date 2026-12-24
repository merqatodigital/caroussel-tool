import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: [".env.local", ".env"], quiet: true });
const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL in your environment before preparing the database.");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  dbCredentials: { url },
});
