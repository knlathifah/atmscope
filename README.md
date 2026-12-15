# ATMScope

ATM network planning on **Mapbox GL JS** and **Next.js**: which machines to keep, relocate, upgrade to CRM, or add a unit to, and where the next machine should go. Deployed to **Vercel** through GitHub Actions, with a preview per pull request and production from `main`.

> All data is generated sample data for a fictional bank ("Bank Contoh") in Jakarta. Demand scores are a synthetic 0–100 index, not population counts.

- **Network:** each machine is scored against the network median and its neighbours within 500 m, with a recommendation and the reasons behind it
- **Opportunities:** high-demand areas with no machine within about a 5-minute walk, ranked
- **Walking reach:** 5- or 10-minute isochrones from the Mapbox Isochrone API, with the machines and demand inside
- **EN/ID:** English on every fresh visit; Indonesian through the header toggle, kept in the URL (`?lang=id`)
- Shareable state in the URL (`?view=opportunities&sel=C1&walk=10`)

Architecture, security, and CI/CD decisions: [`docs/CODE_REVIEW.md`](docs/CODE_REVIEW.md) (in Indonesian).

## Run locally

Node 22 (see `.nvmrc`).

```bash
npm ci
cp .env.example .env.local   # set NEXT_PUBLIC_MAPBOX_TOKEN to a public token (pk.)
npm run dev
```

Without a token the app still runs: lists, filters, and analysis work, and the map area shows a setup message.

| Script | What it does |
|---|---|
| `npm run check` | lint, typecheck, test, build (same as CI) |
| `npm run data` | regenerate the sample data (deterministic) |

## Mapbox tokens

Create **two public tokens** at [account.mapbox.com](https://account.mapbox.com/access-tokens/), one for Preview and one for Production.

| Setting | Value |
|---|---|
| Scopes | `styles:read`, `styles:tiles`, `fonts:read` only |
| URL restriction, Production | your production domain, e.g. `https://atmscope.vercel.app` |
| URL restriction, Preview | `https://*-<vercel-account>.vercel.app` and `http://localhost:3000` |

Never use an `sk.*` token here. The app refuses it, and CI fails if one ends up in the bundle. A `pk.*` token is visible in the browser by design; URL restrictions stop other sites from using it.

## Deploy setup (once)

1. **Link a Vercel project:** `npx vercel@69 link`. Copy `orgId` and `projectId` from `.vercel/project.json` (git-ignored).
2. **Vercel env** (Project → Settings → Environment Variables): `NEXT_PUBLIC_MAPBOX_TOKEN`, different values for *Preview* and *Production*.
3. **Vercel token:** Account Settings → Tokens, scoped to the team that owns the project.
4. **GitHub secrets** (Settings → Secrets and variables → Actions):

   | Secret | Value |
   |---|---|
   | `VERCEL_TOKEN` | from step 3 |
   | `VERCEL_ORG_ID` | `orgId` |
   | `VERCEL_PROJECT_ID` | `projectId` |
   | `GITLEAKS_LICENSE` | only for repos owned by an organization |

5. **GitHub environments:** create `preview` and `production`. On `production`, add required reviewers and restrict it to `main` if releases need a manual approval.
6. **Branch protection on `main`:** require a PR and the checks `CI / Lint, typecheck, test, build` and `CI / Secret scan`.

`vercel.json` turns off Vercel's automatic Git deployments, so nothing deploys unless CI passes.

```
feature branch → PR → CI → preview deploy → URL commented on the PR
                merge → CI → production deploy
```

## Structure

```
src/components/map/       the only code that imports mapbox-gl
src/components/planner/   panels, lists, details (plain React)
src/i18n/                 en.ts (source of keys), id.ts, provider
src/lib/analysis.ts       business rules as pure functions; thresholds in RULES
src/lib/datasets/         zod schemas and the NetworkDataProvider interface
src/lib/isochrone.ts      Isochrone client with cache
scripts/                  sample data generator
tests/                    schemas, analysis, i18n parity, URL state, isochrone cache
```

**Using real data:** implement `NetworkDataProvider` against an authenticated internal API and pass it instead of `sampleProvider`. Keep cash levels, replenishment schedules, and cash-in-transit routes out of any public deployment.

## Design

Mapbox-style dark theme: the `dark-v11` vector basemap full-bleed, a floating slate panel (`#0F172A`), and Mapbox blue `#4264FB` for interaction. Points carry a dark outline and every colour is paired with a text label. Contrast pairs are listed in `docs/CODE_REVIEW.md` §7.

The UI was first designed for `satellite-streets-v12`, but the Mapbox account behind the deployed token answers every raster tile request (satellite and terrain) with HTTP 429, while vector tiles work. To try satellite again, change `MAP_DEFAULTS.style` in `src/lib/config.ts`; the colours were chosen to work on both.
