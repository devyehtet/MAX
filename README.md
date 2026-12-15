# MAX

MAX is a direct advertising network with a React/TypeScript dashboard, a Node.js ad server, and persistent SQLite or Turso/libSQL storage.

## Features

- Creative uploads, image ads, rich media and HTML5 creatives.
- Publisher registration, placements, ad tags and publisher SDK integration.
- Campaign schedules, budgets, CPM/CPC/CPA/CPL buying types and reporting.
- Impression and click tracking, server-side conversion attribution and CSV exports.
- Publisher audience controls and optional consent-based network retargeting.
- Local SQLite hosting and a Vercel serverless adapter using Turso.

## Requirements

Node.js 22.13 or newer and npm. Use a supported Node.js release with `node:sqlite` support.

## Run locally

```sh
npm ci
npm run build
npm start
```

Open http://localhost:5191 and choose **Connect local workspace**. A new installation starts with an empty database. Local mode binds to the local computer by default.

For development with live reload:

```sh
npm run dev
```

The development dashboard uses port 5190, the ad server uses 5191, and the publisher test page uses 5192. Alternatively, run `npm run publisher` separately after starting the server.

## Publisher setup

1. Register a publisher and its exact website origin in the dashboard.
2. Create a placement with the required dimensions.
3. Upload a matching creative and create an eligible campaign.
4. Activate the campaign and copy the placement's ad tag into the publisher page.
5. Test rendering, impressions, clicks and reporting on the registered origin.

Use the actual placement ID and deployed ad-server domain. `localhost` and `127.0.0.1` count as separate origins. Publisher SDK installation and optional audience controls are managed from the dashboard.

## Deploy to a server and domain

```sh
npm ci
npm run build
NODE_ENV=production \
PUBLIC_ORIGIN=https://ads.example.com \
HOST=0.0.0.0 \
PORT=5191 \
DATABASE_PATH=/app/data/reach.sqlite \
ADMIN_PASSWORD='<set-a-unique-secret>' \
node server/index.mjs
```

Set the real values in the hosting provider's secret manager. The administrator password must contain at least 16 characters. Configure HTTPS and a reverse proxy that preserves the public Host header. Persist and back up the database directory. After changing the domain, update `PUBLIC_ORIGIN`, register the intended publisher origins and regenerate their ad tags.

The Dockerfile provides an alternative deployment route. Mount a persistent volume at `/app/data` and configure the same environment variables. A Docker image build is separate from the npm checks.

## Vercel and Turso

The supplied `vercel.json` routes API and ad-serving requests to `api/index.mjs`. Configure:

| Variable | Purpose |
| --- | --- |
| `PUBLIC_ORIGIN` | Exact HTTPS URL for the deployment |
| `ADMIN_PASSWORD` | Administrator login secret |
| `TURSO_DATABASE_URL` | Durable database URL |
| `TURSO_AUTH_TOKEN` | Database access credential |

Production credentials, existing database contents, sessions and hosting account bindings are not included. Deploying this repository does not copy existing campaigns or live records. Existing `reach` names in internal files, storage keys and APIs are retained for compatibility.

## Conversion tracking

Capture `max_click_id` on the advertiser's landing page and retain it through the order or lead flow. The advertiser's server sends the conversion event to `/track/conversion` with the campaign's authenticated key. Keep that key on the server. Page views do not automatically count as purchases or leads.

## Validation

```sh
npm test
npm run build
```

The test suite covers ad delivery, authentication, campaign budgets, event deduplication, publisher restrictions, audience controls, rich-media behavior and persistent storage. Tests use isolated fixtures; maintenance and demo scripts under `scripts/` should only be run against their intended environment. The ordinary build does not apply deployment maintenance unless `REACH_PIPELINE_SETUP` is explicitly set.

## Source layout

| Directory | Contents |
| --- | --- |
| `src/` | Dashboard UI |
| `server/` | HTTP server, storage, ad delivery and audience services |
| `shared/` | Shared validation and configuration |
| `public/` | Browser SDKs, creative assets and hosted integration pages |
| `api/` | Serverless entry point |
| `tests/` | Automated checks |
| `docs/` | Publisher and campaign integration guides |
| `examples/` | Sample creative and embed files |

## Maintainer

[Ye Htet Aung](https://github.com/devyehtet)
