# GATE EC Research Terminal — portable hosting edition

The complete Aurora interface, 520-question research corpus, difficulty analytics, PYQ tools, rank and admissions workspaces, and technical recruitment directory are included. Start with **[HOSTING_GUIDE.md](HOSTING_GUIDE.md)** for deployment steps.

This edition also includes the combined **Score Line + GATE Seat Map** atlas: nationwide programme references and round histories, degree/paper mappings, placements, company observations, GATE reports, historical PSU cutoffs and BITS reported ranges. All browsing data is bundled and fetched by workspace. See [COMBINED_ATLAS_HANDOFF.md](COMBINED_ATLAS_HANDOFF.md) for exact coverage, provenance and limitations.

| Destination | Setup |
| --- | --- |
| **Render — full app** | Use the root `render.yaml` and [RENDER_DEPLOYMENT.md](RENDER_DEPLOYMENT.md). One Docker web service with a persistent `/data` disk; the Render URL is detected automatically. Review paid service and disk charges before applying. |
| **Railway — recommended for the full app** | Import this repository. Attach a volume at `/data`; set `PUBLIC_ORIGIN`, `SESSION_SECRET`, `SQLITE_PATH=/data/workspace.sqlite` and `RUN_SCHEDULER=true`. Keep one replica. Dockerfile and Railway configuration are included. |
| **Netlify / Vercel** | Import this repository; build `npm run build`, output `public`. Set `BACKEND_ORIGIN` to the Railway backend and use the frontend domain as Railway's `PUBLIC_ORIGIN`. Without a backend, public snapshot browsing remains available. |
| **Netlify Drop / GitHub Pages** | Use the separate prebuilt `GATE_EC_COMBINED_NETLIFY_DROP.zip`. This public edition has no account database or background source checks. |

The independent deployment uses its own website accounts and SQLite database. Original hosted accounts, private data, secrets and cloud schedules do not transfer. External alerts require provider configuration and recipient consent.

## Develop and verify

Use **Node 24** and npm.

```sh
npm ci
npm run build
npm run verify
```

`npm start` runs the production Node server once the required environment variables are set. It serves `public/`, the account API and the background runner. `npm run dev` is a separate local development preview. Copy `.env.example` for reference; the production server reads environment variables supplied by your host.

Register normally, then use `npm run owner:lookup -- your-email@example.com` in the hosted service shell to find the UUID for `OWNER_USER_ID`. Public registration never grants owner access automatically.

Edit `src/ui`, `src/app`, `src/features` and `src/domains`, then rebuild. The analytical engines and research data in `dist/` are required source assets; keep them in Git. `public/` is generated and can be rebuilt. Do not commit `.env`, session secrets, database files or `node_modules`.

Deploy from the repository-root source. Distribution ZIPs and eight regenerated interface bundles are deliberately excluded from Git. `npm run build` recreates those bundles. Keep the remaining `dist/` research assets, `research/` evidence inputs and the referenced `vendor/` baselines; the build and preservation checks use them.

The older integration and Sites handoff documents are retained as project history. Follow **HOSTING_GUIDE.md** and the portable runtime configuration for this export.

## Marks-based Study Planner

The public Planner now separates core EC subjects from common sections, ranks by recorded marks, shows annual and topic evidence, and supports local strength preferences and matching CSV exports. See [MARKS_PLANNER_UPDATE.md](MARKS_PLANNER_UPDATE.md) for formulas, data coverage, checks and the eight-task change history.
