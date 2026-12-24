# MerQato Editorial Studio

**Build language: TypeScript** (Node.js 22 · Next.js 16 · React 19 · PostgreSQL). Full details in [TECH_STACK.md](TECH_STACK.md), including the complete code tree.

## Find the artwork without running the app

Extract the whole project, then double-click **ARTWORK.html**. The index uses only relative links and works without a connection, an account, Node or PostgreSQL. Open any image to get the original. On a computer you can also right-click it and choose *Save image as*. On a phone, press and hold.

This handoff contains 17 library originals:

| Folder | Contents |
| --- | --- |
| [public/plates/](public/plates/) | 12 original PNG illustrations. The separate El Nido JPEG is a Photo to ink example, not another library item. |
| [public/demo/](public/demo/) | 4 original PNG illustrations from the sample issue. |
| [studio-artwork/](studio-artwork/) | The uploaded [cassette-and-compass cover](studio-artwork/cassette-and-compass.jpg) in its original JPEG format. |

`public/plates/thumbs` contains small WebP previews, **not** the original images. The bundled fonts are in `public/fonts`. The studio illustrations are AI-assisted. Photo to ink example: [Nothing Ahead / Pexels](https://www.pexels.com/photo/scenic-view-of-el-nido-limestone-cliffs-35649530/).

## Download or transfer images added later

The source is a point-in-time snapshot, not a live backup. After installation, uploads, logos and saved Photo to ink prints live in PostgreSQL. They are **not** automatically committed to Git. No subscription is required.

1. On the old installation choose **Artwork Library → Download ZIP** at the top for everything. For a subset, use the ZIP link in the filtered view or under Saved. Artwork files do not require publication approval.
2. Keep the ZIP somewhere private. It contains original images under `artwork/`, `credits.txt` and the portable manifest `merqato-artwork.json`. A downloaded publication carousel is a different ZIP.
3. On the new installation, open **Artwork Library → Upload artwork → Restore ZIP**. Choose the intact library ZIP, review the counts and click **Restore images**. You can also drop the ZIP on the library. Existing matches are skipped; bookmarks merge. For old ZIPs without a manifest, extract and upload the images directly.
4. If your browser blocks downloads inside a preview, open the studio in a separate tab from the host’s preview toolbar and try again. To save just one picture, open its details, right-click the full image or press and hold. “Bookmark” keeps a selection in the studio; it does not save a file to your device.

The library ZIP does **not** include drafts, page order, crops, approval history, logo selection, exports or settings. For an exact workspace transfer, use a private PostgreSQL backup and restore it into an empty database **before starting the new installation**. Treat database backups as sensitive: settings can include API keys. Never commit them to a repository.

## Move the project to GitHub

- Use a private repo. Extract the project and commit its contents, not just the project ZIP. Keep the file paths above intact. Include `src/`, `public/`, `studio-artwork/cassette-and-compass.jpg`, `ARTWORK.html`, the configuration files and the npm lockfile. If this upload should not travel with the repository, omit it and use a private artwork ZIP instead.
- Check what is staged. `.gitignore` excludes local `.env` files, ZIP archives, build output and dependency folders. When uploading through a website, manually exclude these too. Commit only `.env.example` as an environment template. Don't commit keys, `.env`, client records or a database dump.
- GitHub stores the code and files. GitHub Pages cannot run this full-stack app. Use a Node host and persistent PostgreSQL. This is an internal studio with no built-in sign-in. Restrict access to the entire installation, including `/api/`, before going online. Files under `public/` are served as static files; `studio-artwork/` is not a static route, but imported artwork can be fetched by anyone with studio access.

## Writing providers

The studio still works without an AI service. **AI Models** is available in the navigation, from Brand Settings, in New Story and inside the editor’s Writing assistant. Review every suggestion before applying it. Model changes do not rewrite saved issues. Artwork, image treatments and downloads do not need a model.

- **OpenRouter:** browse and filter the public text catalogue without a key. Select a model, paste a standard OpenRouter inference key and choose **Save & sync**. A preference saved without a key cannot generate text. The catalogue uses the authenticated `/models/user` list once a key is supplied. **Refresh models** requests a fresh list and prices; a cached list during an outage cannot activate a writer. Green next to the catalogue indicates a successful list fetch. Green beside the writing model indicates a verified connection and an available saved selection, not a guarantee of future quota. Syncing does not send a chat completion. Only explicit writing requests can use credits. Rates are base USD per million text tokens; dynamic routers appear under Paid with variable pricing. Free models are rate-limited. The studio never changes model IDs as a fallback.
- **Ollama → This computer:** the browser connects to a loopback address (default `http://127.0.0.1:11434`). Install and start Ollama, pull a local chat model, then select it in the studio. Only the local address and model name are stored in this browser. If needed, allow local network access and set `OLLAMA_ORIGINS` to the exact trusted studio origin before restarting Ollama. Do not expose Ollama publicly. Browser policies in some embedded previews block local access. Try a separate window or run the studio locally. Inference goes directly to Ollama, but creating an issue still saves the brief and the resulting text on the studio server. Do not use a cloud tag. For strictly local Ollama installations, set `OLLAMA_NO_CLOUD=1` on the machine running Ollama.
- **Ollama → Studio server:** use an Ollama instance accessible from the Next.js host. Configure the trusted server origin with `OLLAMA_BASE_URL` and optionally `OLLAMA_MODEL`. No OpenRouter credential is sent to Ollama. The server and browser are often different machines. A device selection takes precedence over the shared studio default in that browser only.
- **Secrets:** keep the studio private and restrict access to the entire installation. People who can use it can make writing requests with the shared credentials. Prefer `OPENROUTER_API_KEY` and optionally `OPENROUTER_MODEL` on the server. With only an environment key the default is `openrouter/free`. Keys entered through the UI are stored in the studio’s PostgreSQL settings, not returned by the settings API. Protect the database and backups accordingly. Remove a stored key to return to an environment key. Legacy `AI_BASE_URL`, `AI_MODEL` and `AI_API_KEY` are supported. To use a different OpenAI-compatible provider set its trusted base URL on the server; the browser cannot redirect a saved key to another host.

Provider marks: Lobe Icons (MIT; see [licence](docs/lobe-icons-license.txt)).

## Run from a clean checkout

Use a current Node.js 22 release, npm and an empty PostgreSQL database. Copy `.env.example` to `.env` and set `DATABASE_URL` privately. Both the Next server and Drizzle read this value. The AI variables are optional.

```sh
npm ci
npx drizzle-kit push
npm run build
npm run start
```

For development, use `npm run dev` in place of the last two commands. Open `/artwork` to initialise the bundled library. Open `/publications` for the reference issue on a fresh installation. The initial uploaded cover remains editable and is imported once, without duplicating a matching image or resurrecting a deliberately deleted item. Deploy the full project (including the originals); a build directory alone is not the project.
