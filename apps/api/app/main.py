"""DailyMeal API — own food API over an imported DuckDB/Parquet store.

Runtime never calls the external food provider, so the provider's
15 calls/minute limit cannot block the app. Data is imported once by
data/import_food_data.py and read here, read-only, with parameterised
queries only.
"""
import os
from pathlib import Path

import duckdb
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

def _find_parquet() -> Path:
    """Locate foods.parquet in every layout we run in.

    FOODS_PARQUET wins. Otherwise: the monorepo copy
    (data/processed/foods.parquet), then the copy bundled beside the API
    for serverless hosting (apps/api/foods.parquet, which is the project
    root in the Vercel bundle), then the working directory.
    """
    env = os.environ.get("FOODS_PARQUET")
    if env:
        return Path(env)
    here = Path(__file__).resolve()
    candidates = [
        here.parents[3] / "data" / "processed" / "foods.parquet"
        if len(here.parents) > 3 else None,
        here.parents[1] / "foods.parquet",
        Path.cwd() / "foods.parquet",
        Path("/var/task/foods.parquet"),
    ]
    for candidate in candidates:
        if candidate is not None and candidate.exists():
            return candidate
    # Serverless bundle fallback: the deployment tooling inlines files
    # with a per-file size cap, so the parquet may ship split as
    # foods.parquet.part1, .part2, ... beside the API. Join the parts
    # into /tmp (the writable dir on Vercel) once per cold start.
    bundle_dir = here.parents[1]
    parts = sorted(bundle_dir.glob("foods.parquet.part*"))
    if parts:
        joined = Path("/tmp/foods.parquet")
        joined.write_bytes(b"".join(part.read_bytes() for part in parts))
        return joined
    return candidates[1]


PARQUET = _find_parquet()
COLUMNS = ["id", "name", "category", "protein_g", "calories_kcal", "carbs_g",
           "fat_g", "fiber_g", "sugar_g", "sodium_mg"]
NUTRIENT_COLS = COLUMNS[3:]
SORTS = {
    "relevance": "length(name) ASC",
    "protein_desc": "protein_g DESC NULLS LAST, length(name) ASC",
    "protein_asc": "protein_g ASC NULLS LAST, length(name) ASC",
    "calories_asc": "calories_kcal ASC NULLS LAST, length(name) ASC",
    "name": "name ASC",
}

app = FastAPI(title="DailyMeal API", version="1.0.0")
origins = [o.strip() for o in os.environ.get(
    "CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware, allow_origins=origins,
    allow_methods=["GET", "POST"], allow_headers=["*"],
)


def query(sql: str, params: list):
    con = duckdb.connect(read_only=False)
    try:
        con.execute(
            f"CREATE VIEW foods AS SELECT * FROM read_parquet('{PARQUET}')")
        return con.execute(sql, params).fetchall()
    finally:
        con.close()


def to_food(row) -> dict:
    return dict(zip(COLUMNS, row))


@app.get("/health")
def health():
    try:
        count = query("SELECT count(*) FROM foods", [])[0][0]
    except Exception as exc:  # data file missing/unreadable
        raise HTTPException(status_code=503, detail=f"food data unavailable: {exc}")
    return {"status": "ok", "foods": count}


@app.get("/categories")
def categories():
    rows = query(
        "SELECT category, count(*) FROM foods GROUP BY category ORDER BY category", [])
    return [{"category": r[0], "foods": r[1]} for r in rows]


@app.get("/foods")
def search_foods(
    q: str = "",
    min_protein: float | None = Query(default=None, ge=0),
    category: str | None = None,
    sort: str = "relevance",
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    if sort not in SORTS:
        raise HTTPException(status_code=422, detail=f"sort must be one of {sorted(SORTS)}")
    where, params = [], []
    for token in q.strip().lower().split():
        # Every word must appear, in any order: "chicken breast" also finds
        # "Chicken, broilers or fryers, breast, meat only, cooked, roasted".
        where.append("lower(name) LIKE ?")
        params.append(f"%{token}%")
    if min_protein is not None:
        where.append("protein_g >= ?")
        params.append(min_protein)
    if category:
        where.append("category = ?")
        params.append(category)
    clause = f"WHERE {' AND '.join(where)}" if where else ""
    total = query(f"SELECT count(*) FROM foods {clause}", params)[0][0]
    rows = query(
        f"SELECT {', '.join(COLUMNS)} FROM foods {clause} "
        f"ORDER BY {SORTS[sort]} LIMIT ? OFFSET ?",
        [*params, limit, offset],
    )
    return {"total": total, "limit": limit, "offset": offset,
            "foods": [to_food(r) for r in rows]}


@app.get("/foods/{food_id}")
def food_detail(food_id: int):
    rows = query(
        f"SELECT {', '.join(COLUMNS)} FROM foods WHERE id = ?", [food_id])
    if not rows:
        raise HTTPException(status_code=404, detail="food not found")
    return to_food(rows[0])


class PlanItem(BaseModel):
    food_id: int
    grams: float = Field(gt=0, le=5000)


class CalculateRequest(BaseModel):
    items: list[PlanItem] = Field(min_length=1, max_length=200)


@app.post("/meal-plans/calculate")
def calculate(body: CalculateRequest):
    ids = [item.food_id for item in body.items]
    placeholders = ", ".join("?" for _ in ids)
    rows = query(
        f"SELECT {', '.join(COLUMNS)} FROM foods WHERE id IN ({placeholders})", ids)
    by_id = {row[0]: to_food(row) for row in rows}
    missing = [i for i in ids if i not in by_id]
    if missing:
        raise HTTPException(status_code=404, detail=f"food ids not found: {missing}")
    items, totals = [], {col: 0.0 for col in NUTRIENT_COLS}
    for item in body.items:
        food = by_id[item.food_id]
        factor = item.grams / 100.0
        nutrition = {
            col: (round(food[col] * factor, 2) if food[col] is not None else None)
            for col in NUTRIENT_COLS
        }
        for col in NUTRIENT_COLS:
            if nutrition[col] is not None:
                totals[col] += nutrition[col]
        items.append({"food_id": food["id"], "name": food["name"],
                      "grams": item.grams, "nutrition": nutrition})
    return {"items": items,
            "totals": {col: round(value, 2) for col, value in totals.items()}}
