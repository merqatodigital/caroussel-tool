# Kasama

"Go visible for a moment. Find your people."

Ghost-mode proximity networking PWA. Mobile-first, runs on Cloudflare (Workers + D1 + Durable Objects).

> **Status:** frontend + Cloudflare scaffolding complete. Backend routes are stubs (`501`) — see `src/worker/index.ts`.

## Stack

- React 18 + Vite + TypeScript + Tailwind + PWA (`vite-plugin-pwa`)
- Hono on Cloudflare Workers
- Cloudflare D1 (SQLite) — `migrations/0001_init.sql`
- Durable Object `CellRoom` per H3 cell (WebSocket, hibernation)
- Cron Trigger every 60s to expire sessions
- `h3-js` computed **client-side** — raw coordinates never leave the device
- Fonts: Instrument Serif, Geist, Geist Mono (`@fontsource`)

## Privacy invariant (hard rule)

- No table may have columns named `latitude`, `longitude`, `lat`, `lng`, `coords`, or `location`. Only `h3_cell` and `h3_resolution`.
- Raw geolocation is used only client-side to compute the H3 cell. Never sent to the server, never logged, never stored.
- H3 resolution 8 (~460 m). Proximity uses k-ring 2 (19 cells).
- Distance is returned only as a bucket: `0.5 km` / `1 km` / `2 km` / `3+ km`.
- k-anonymity: fewer than 2 matching visible users in the k-ring → `/api/nearby` returns `[]`.

Verify any time:

```sh
grep -rE "latitude|longitude|[^a-z_]lat[^a-z_]|[^a-z_]lng[^a-z_]|coords|location" migrations/ src/ || echo "clean"
```

## Local dev

```sh
npm install
npm run db:migrate:local   # apply migrations to local D1
npm run dev:all            # vite (:5173) + wrangler dev (:8787)
```

Vite proxies `/api` and `/ws` to the worker, so the browser talks to one origin.

The frontend currently falls back to `src/lib/mock.ts` whenever a route returns `501`, so every screen is clickable before the backend exists. Once the Hono routes are implemented, delete `mockFallback` behaviour in `src/lib/api.ts`.

## Backend checklist (yours)

- [ ] `src/worker/auth.ts` — HMAC cookie auth middleware
- [ ] `POST/DELETE /api/sessions` — create/delete `visibility_sessions` (`h3_cell` only)
- [ ] `GET /api/nearby` — k-ring query, scoring (trade 30 / values 30 / passions 20 / intent 10 / ring 10-7-5), filter ≥ 40, `< 2 → []`
- [ ] `POST /api/connections` + accept flow; every query checks `session.profile_id`
- [ ] `messages` CRUD + 3s polling endpoint
- [ ] `CellRoom` WS roster + broadcast (`src/worker/cell-room.ts`)
- [ ] `POST /api/dev/seed` + `scripts/seed.ts` (10 profiles: 4 in cell, 4 ring 1, 2 ring 2)

## Deploy to Cloudflare

```sh
wrangler d1 create kasama-db          # put the returned id into wrangler.toml
npm run db:migrate:remote
wrangler secret put SESSION_SECRET
npm run build && npm run deploy
```

`wrangler.toml` already binds D1 (`DB`), the `CELL_ROOM` Durable Object, and the `* * * * *` cron.

## GitHub push

```sh
git init && git add -A && git commit -m "kasama scaffold"
git remote add origin git@github.com:<you>/<repo>.git
git push -u origin main
```
