<p align="center"><img src="assets/logo.svg" alt="DailyMeal logo" width="160" /></p>

<h1 align="center">DailyMeal</h1>

Build your own meal plan — search foods, set grams, and see live protein and nutrition totals.

<p align="center">
  বাংলা · English
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-20303c">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-009688">
  <img alt="DuckDB" src="https://img.shields.io/badge/DuckDB-e4573d">
</p>

<p align="center">
  <a href="https://demeter-xi-amber.vercel.app/">
    <img alt="Live site" src="https://img.shields.io/badge/Live%20site-e4573d?style=for-the-badge">
  </a>
  <a href="https://demeter-api.vercel.app/health">
    <img alt="Food API" src="https://img.shields.io/badge/Food%20API-20303c?style=for-the-badge">
  </a>
  <a href="https://github.com/sajedrahmanorpo/myDailyMeal/archive/refs/heads/main.zip">
    <img alt="Download ZIP" src="https://img.shields.io/badge/Download%20ZIP-20303c?style=for-the-badge">
  </a>
</p>

## Why DailyMeal has its own food API

The external food-data provider blocks calls after more than 15 requests per
minute, and unblocking means contacting the provider directly. A meal-plan
search box would hit that limit in normal use. So DailyMeal never calls the
provider at runtime:

```
provider data file ──import once──▶ DuckDB / Parquet ──▶ FastAPI ──▶ Next.js
```

The import script (`data/import_food_data.py`) cleans the file and pivots it
into one wide table: food name, category, and per-100 g protein, calories,
carbs, fat, fiber, sugar and sodium. The API serves that table read-only.
Search can be typed in freely; nothing outside this repo is called.

Current data: USDA FoodData Central, SR Legacy (April 2018) — 7,793 foods.
See `data/README.md` for source, licence and how to swap in the provider's
own file when it is available.

## Features

- Custom meal plan: Breakfast, Lunch, Dinner, Snack
- Food search with minimum-protein and category filters, sorted by match,
  protein or calories
- Gram editing per food, with live protein / calories / carbs / fat totals
- Daily protein target from weight + goal, with manual override and progress
- Week plan: save named days, load them back
- Grocery list aggregated from today plus saved days
- No account in v1; the plan is saved in your browser
- If the API is offline, the site falls back to a bundled set of common
  foods and says so on screen

## Stack

- Frontend: Next.js (`apps/web`)
- Backend: Python, FastAPI, DuckDB (`apps/api`)
- Data pipeline: Python + DuckDB (`data/`)

## Run locally

First generate the food data (the processed Parquet/DuckDB files are binary
and are not committed; the import script rebuilds them from the official
USDA download):

```bash
python3 -m venv .venv && .venv/bin/pip install duckdb
.venv/bin/python data/import_food_data.py --download
```

With Docker (both services):

```bash
docker compose up --build
# web: http://localhost:3000   api: http://localhost:8000/health
```

Without Docker:

```bash
# API
cd apps/api
python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --port 8000

# Web (new terminal)
cd apps/web
npm install
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev
```

Re-running the import command above refreshes the food data any time.

## API

| Endpoint | What it does |
| --- | --- |
| `GET /health` | Status and food count |
| `GET /foods?q=&min_protein=&category=&sort=&limit=&offset=` | Search foods |
| `GET /foods/{id}` | One food, per-100 g nutrition |
| `GET /categories` | Food categories with counts |
| `POST /meal-plans/calculate` | `{"items":[{"food_id":1,"grams":150}]}` → per-item and total nutrition |

## Deploy

- **Frontend:** deploy `apps/web` to Vercel. Set `NEXT_PUBLIC_API_URL` to
  your API's public URL. Without it, the site still works on the bundled
  common-foods data and shows an "Offline data" badge.
  Live: https://demeter-xi-amber.vercel.app/
- **Backend on Vercel (preferred, no extra account):** deploy `apps/api`
  as its own Vercel project (framework: FastAPI). `apps/api/main.py` is the
  entrypoint Vercel detects, `apps/api/vercel.json` sets the function
  options, and `apps/api/foods.parquet` ships inside the function bundle.
  Set `CORS_ORIGINS` to your frontend origin (comma-separated).
  Live: https://demeter-api.vercel.app/health (`{"status":"ok","foods":7793}`).
  If the
  deployment tooling caps inline file size, the parquet may instead ship
  split as `foods.parquet.part1`, `.part2`, ... — the API joins the parts
  on cold start (see `_find_parquet` in `apps/api/app/main.py`).
- **Backend on Render (fallback):** `render.yaml` at the repo root is a
  ready Blueprint (free Docker web service, health check `/health`,
  `CORS_ORIGINS` preset). Connect the repo in Render, or create a Docker
  web service from `apps/api/Dockerfile` with the repo root as build
  context; the platform's `PORT` is honoured. Railway or Fly.io work the
  same way. The food data ships inside the image; no database service is
  needed.

## Note

DailyMeal helps you plan meals. It is not medical advice.

## Licence

MIT — see `LICENSE`. Food data: USDA FoodData Central, public domain;
see `data/README.md`.

---

Made by Sajed Rahman
