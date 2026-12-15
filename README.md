# ATMScope

ATM network planning on **Mapbox GL JS** and **Next.js**: which machines to keep, relocate, upgrade to CRM, or add a unit to, and where the next machine should go. Deployed to **Vercel** through GitHub Actions, with a preview per pull request and production from `main`.

> All data is generated sample data for a fictional bank ("Bank Contoh") and three fictional competitors in Jakarta. Demand scores are a synthetic 0–100 index, not population counts.

- **Network:** each machine is scored against the network median and its neighbours within 500 m, with a recommendation and the reasons behind it
- **Opportunities:** high-demand areas with no machine within about a 5-minute walk, ranked
- **Walking reach:** 5- or 10-minute isochrones from the Mapbox Isochrone API, with the machines, competitors and demand inside
- **Layers panel:** toggle recommendations, overlap lines (machines within 500 m), branches, competitor ATMs (fictional banks A, B, C) and the demand grid; hover any point for details
- **Widgets:** recommendation counts that filter the map, machine type and location filters, machines per area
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

Light analysis layout: the `light-v11` vector basemap, a floating Layers panel with a legend per layer, hover tooltips, a search box, and a Widgets column on the right. Mapbox blue `#4264FB` marks interaction. Recommendation colours: keep `#0D9488`, relocate `#DC2626`, upgrade to CRM `#2563EB`, add unit `#B45309`; competitors `#C026D3`; overlap lines `#16A34A`. Each is at least 3:1 against white and paired with a text label. Contrast pairs are in `docs/CODE_REVIEW.md` §7.

The basemap style lives in `MAP_DEFAULTS.style` (`src/lib/config.ts`). Raster styles such as satellite currently return HTTP 429 for the deployed account, so vector styles are used.
