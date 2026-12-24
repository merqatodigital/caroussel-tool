# MerQato Editorial Studio — Tech Stack & Code Tree

## Build language

**TypeScript** — the whole project is written in TypeScript (strict mode, ~7,700 lines across `src/` and `tests/`). To build it out you need:

| Requirement | Version |
| --- | --- |
| Language | **TypeScript 5.9** (strict) |
| Runtime | **Node.js 22** (current LTS release) |
| Package manager | npm (uses `npm ci`) |
| Database | PostgreSQL (empty database required) |

```sh
npm ci
npx drizzle-kit push   # create schema in DATABASE_URL
npm run build          # next build
npm run start          # next start
```

Scripts: `dev` · `build` · `start` · `lint` (ESLint 9) · `typecheck` (`tsc --noEmit`).

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16.4 (App Router, RSC, route handlers) |
| UI library | React 19.2 |
| Styling | Tailwind CSS 4.1 (PostCSS plugin) + colocated plain `.css` files |
| Icons | lucide-react, @lobehub/icons-static-svg (MIT) |
| Fonts | Fontsource — Open Sans / Open Sans Condensed / Tinos |
| Database | PostgreSQL via `pg` + Drizzle ORM 0.45 (schema-first, `drizzle-kit push`) |
| DB schema | `publications`, `pages`, `assets` (bytea images), `settings`, `export_history` |
| AI providers | OpenRouter (key via env or UI), Ollama (browser loopback or studio server), any OpenAI-compatible endpoint |
| Images | `sharp` (server processing), Photo-to-ink pipeline (`ink.ts` + worker) |
| Export | `html-to-image` (PNG proofs), `jsPDF` (PDF), `jszip` / `yazl` / `unzipit` (library + carousel ZIPs, restore) |
| Config | `dotenv` (`.env` / `.env.local`), `.env.example` template |
| Testing / QA | `tests/writing.test.ts`, ESLint 9 flat config, `tsc --noEmit` |
| Lint | ESLint 9.39 + `eslint-config-next` (`eslint.config.mjs`) |

Environment variables (see `.env.example`): `DATABASE_URL` (required), `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY`.

## Code tree

```
merqato-editorial-studio/
├── README.md                     # setup, artwork handoff, AI provider guide
├── TECH_STACK.md                 # this file
├── ARTWORK.html                  # offline artwork index (relative links)
├── package.json                  # scripts + dependency manifest
├── tsconfig.json                 # strict TS, path alias @/* → src/*
├── next.config.ts                # Next.js config
├── drizzle.config.ts             # Drizzle Kit → PostgreSQL
├── eslint.config.mjs             # ESLint 9 flat config
├── postcss.config.mjs            # Tailwind CSS 4 PostCSS
├── .env.example                  # environment template (no secrets)
├── .gitignore
├── docs/
│   ├── carousel-export-plan.md   # carousel export design notes
│   └── lobe-icons-license.txt    # MIT licence for provider marks
├── src/
│   ├── app/                      # Next.js App Router
│   │   ├── layout.tsx            # root layout, fonts, nav
│   │   ├── page.tsx              # home / dashboard
│   │   ├── globals.css
│   │   ├── artwork/page.tsx      # artwork library
│   │   ├── brand/page.tsx        # brand settings
│   │   ├── exports/page.tsx      # export history
│   │   ├── models/page.tsx       # AI model desk
│   │   ├── new/                  # new story wizard (page.tsx, new.css)
│   │   ├── publications/         # issue list, [id]/ detail, [id]/export/
│   │   ├── templates/page.tsx    # page templates
│   │   └── api/                  # Route Handlers (REST)
│   │       ├── ai/assist/        # writing assistant
│   │       ├── ai/models/        # model catalogue / sync
│   │       ├── assets/           # library CRUD + [id] + library.zip download
│   │       ├── exports/          # carousel export jobs
│   │       ├── health/           # health check
│   │       ├── pages/[id]/       # page content
│   │       ├── publications/     # issues + [id] + [id]/reorder
│   │       ├── seed/             # demo seed
│   │       └── settings/         # settings (keys never returned)
│   ├── components/
│   │   ├── ai/                   # assistant, model desk/list, status, mark
│   │   ├── artwork/              # library, catalogue, detail, upload,
│   │   │                         # restore ZIP, photo-to-ink press, placement
│   │   ├── editor/editor.tsx     # page editor
│   │   ├── export/               # export panel + proofs
│   │   ├── publication/          # render.tsx + live-preview.tsx
│   │   ├── image-actions.tsx     # shared image actions
│   │   ├── local-downloads.tsx   # browser-side downloads
│   │   └── nav-links.tsx         # navigation
│   ├── db/
│   │   ├── schema.ts             # Drizzle tables: publications, pages,
│   │   │                         # assets (bytea), settings, export_history
│   │   └── index.ts              # pg pool + drizzle client
│   └── lib/
│       ├── ai/                   # provider.ts, ollama.ts, agent.ts, assist.ts,
│       │                         # catalogue.server.ts, config.server.ts,
│       │                         # models.ts, settings.server.ts, writing-client.ts
│       ├── artwork.ts / artwork-client.ts / artwork-transfer.ts
│       ├── restore-artwork.ts    # ZIP restore logic
│       ├── ink.ts + ink-worker.ts# photo → ink pipeline (worker)
│       ├── brand.ts, collection.ts, demo.ts, image-meta.ts
│       ├── export-client.tsx     # carousel/PDF/PNG export
│       ├── render-ctx.ts         # page render context
│       ├── services.ts           # shared server services
│       ├── types.ts              # shared domain types
│       └── use-studio.ts         # studio state hook
└── tests/
    └── writing.test.ts           # writing assistant tests
```

**Snapshot note:** the delivered archive contained the application source only — no image or font files. The repository now carries **placeholder** assets so every page renders: 12 plate PNGs + 4 demo PNGs in `public/plates` / `public/demo` (each labeled "placeholder" in the artwork itself), matching WebP previews in `public/plates/thumbs/`, the real Open Sans files (via Fontsource) plus Tinos standing in for Liberation Serif in `public/fonts/`, and an `icon.svg` favicon. Replace the placeholders with the original handoff artwork (`public/` and `studio-artwork/`) when the full download is available; `studio-artwork/cassette-and-compass.jpg` is optional and imported once on first run.
