import { Hono } from "hono";
import { CellRoom } from "./cell-room";

export { CellRoom };

export interface Env {
  DB: D1Database;
  SESSION_SECRET: string;
  CELL_ROOM: DurableObjectNamespace;
}

const app = new Hono<{ Bindings: Env }>();

app.get("/api/health", (c) => c.json({ ok: true }));

// ---------------------------------------------------------------------------
// BACKEND GOES HERE (owned by the team).
// Every route below is a stub: implement auth middleware (HMAC cookie
// `kasama_session`), sessions, nearby matching, connections and messages.
// Enforce session.profile_id against requester/recipient on every query.
// ---------------------------------------------------------------------------

app.all("/api/auth/anon", (c) => c.json({ error: "not implemented — backend TODO" }, 501));
app.all("/api/profile", (c) => c.json({ error: "not implemented — backend TODO" }, 501));
app.all("/api/sessions", (c) => c.json({ error: "not implemented — backend TODO" }, 501));
app.all("/api/nearby", (c) => c.json({ error: "not implemented — backend TODO" }, 501));
app.all("/api/connections*", (c) => c.json({ error: "not implemented — backend TODO" }, 501));
app.all("/api/dev/seed", (c) => c.json({ error: "not implemented — backend TODO" }, 501));

// Cron: expire visibility sessions every minute.
const handler: ExportedHandler<Env> = {
  fetch: app.fetch,
  scheduled(_event, env, ctx) {
    ctx.waitUntil(
      env.DB.prepare("DELETE FROM visibility_sessions WHERE expires_at <= unixepoch()").run(),
    );
  },
};

export default handler;
