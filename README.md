# chilimigras.com

A classical-education site: Greek and Latin texts, each beside a public-domain English translation.

- `index.html`, `style.css`, `CNAME`, `.nojekyll` — the placeholder page currently live on GitHub Pages
- `pipeline/` — imports texts from the Perseus Digital Library
  - `catalog.toml` — the 50 texts and their catalog details
  - `import_perseus.py` — fetches and converts them into `data/` (git-ignored)
- `web/` — the new site (Next.js, exported as static HTML)
- `FUTURE.md` — ideas and tasks for later

## Build the site locally

```bash
python3 pipeline/import_perseus.py   # writes data/ (needs internet the first time)
cd web && npm install && npm run build   # writes web/out/
python3 -m http.server 3100 --directory web/out   # then open http://localhost:3100
```

Use `npm run dev` in `web/` for a live-reloading development server.
