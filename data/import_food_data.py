#!/usr/bin/env python3
"""Import a food data file once into DailyMeal's own DuckDB/Parquet store.

Default source: USDA FoodData Central, SR Legacy (April 2018), CSV download.
Runtime never calls the external provider; the API only reads the processed
files this script produces. When Sajed shares the provider's own data file,
point --zip / --dir at it (same FoodData Central CSV layout) or adapt the
nutrient id map below to that file's layout.

Usage:
    python data/import_food_data.py --download
    python data/import_food_data.py --zip path/to/FoodData_Central_sr_legacy_food_csv_2018-04.zip
    python data/import_food_data.py --dir path/to/extracted_csv_folder
"""
import argparse
import json
import sys
import urllib.request
import zipfile
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
PROCESSED = ROOT / "data" / "processed"
FALLBACK_JSON = ROOT / "apps" / "web" / "public" / "fallback-foods.json"

DEFAULT_URL = (
    "https://fdc.nal.usda.gov/fdc-datasets/"
    "FoodData_Central_sr_legacy_food_csv_2018-04.zip"
)

# FoodData Central nutrient ids -> DailyMeal columns (amounts are per 100 g).
NUTRIENTS = {
    1003: "protein_g",
    1008: "calories_kcal",
    1005: "carbs_g",
    1004: "fat_g",
    1079: "fiber_g",
    2000: "sugar_g",
    1093: "sodium_mg",
}

# Common foods kept in the small frontend fallback bundle, so the hosted
# site still works when the API is offline. Values come from the same
# processed table; nothing is typed in by hand.
FALLBACK_KEYWORDS = [
    "chicken breast", "egg, whole", "rice, white", "rice, brown", "lentils",
    "milk, whole", "banana", "oats", "yogurt", "beef, ground", "salmon",
    "tuna", "peanut butter", "chickpeas", "potatoes", "bread, whole-wheat",
    "cheese, cheddar", "tofu", "almonds", "apple", "broccoli", "spinach",
    "carrots", "onions", "tomatoes", "pasta", "quinoa", "shrimp", "turkey",
    "pork", "beans, black", "cottage cheese", "honey", "olive oil",
    "avocado", "mango", "orange", "cucumber", "cauliflower", "peas",
]


def find_csv_dir(base: Path) -> Path:
    if (base / "food.csv").exists():
        return base
    for child in sorted(base.rglob("food.csv")):
        return child.parent
    raise SystemExit(f"food.csv not found under {base}")


def obtain_csv_dir(args) -> Path:
    if args.dir:
        return find_csv_dir(Path(args.dir))
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    zip_path = Path(args.zip) if args.zip else RAW_DIR / "sr_legacy.zip"
    if args.download or not zip_path.exists():
        print(f"Downloading {DEFAULT_URL}")
        urllib.request.urlretrieve(DEFAULT_URL, zip_path)
    extract_dir = RAW_DIR / "extracted"
    with zipfile.ZipFile(zip_path) as zf:
        zf.extractall(extract_dir)
    return find_csv_dir(extract_dir)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--download", action="store_true", help="download the USDA SR Legacy zip")
    parser.add_argument("--zip", help="path to a FoodData Central CSV zip")
    parser.add_argument("--dir", help="path to an extracted FoodData Central CSV folder")
    args = parser.parse_args()

    csv_dir = obtain_csv_dir(args)
    PROCESSED.mkdir(parents=True, exist_ok=True)
    FALLBACK_JSON.parent.mkdir(parents=True, exist_ok=True)

    pivot_cols = ",\n        ".join(
        f"max(amount) FILTER (WHERE nutrient_id = {nid}) AS {col}"
        for nid, col in NUTRIENTS.items()
    )
    con = duckdb.connect()
    con.execute(
        f"""
        CREATE OR REPLACE TABLE foods AS
        SELECT
            f.fdc_id AS id,
            f.description AS name,
            coalesce(c.description, 'Other') AS category,
            {pivot_cols}
        FROM read_csv_auto('{csv_dir}/food.csv', header=true) f
        LEFT JOIN read_csv_auto('{csv_dir}/food_category.csv', header=true) c
            ON c.id = f.food_category_id
        LEFT JOIN read_csv_auto('{csv_dir}/food_nutrient.csv', header=true) fn
            ON fn.fdc_id = f.fdc_id
            AND fn.nutrient_id IN ({", ".join(str(i) for i in NUTRIENTS)})
        GROUP BY f.fdc_id, f.description, c.description
        """
    )
    count = con.execute("SELECT count(*) FROM foods").fetchone()[0]
    with_protein = con.execute(
        "SELECT count(*) FROM foods WHERE protein_g IS NOT NULL"
    ).fetchone()[0]

    parquet_path = PROCESSED / "foods.parquet"
    con.execute(f"COPY foods TO '{parquet_path}' (FORMAT PARQUET, COMPRESSION ZSTD)")
    # Copy beside the API so serverless hosting (Vercel, project root =
    # apps/api) ships the data inside the function bundle.
    api_parquet = ROOT / "apps" / "api" / "foods.parquet"
    api_parquet.write_bytes(parquet_path.read_bytes())

    db_path = PROCESSED / "dailymeal.duckdb"
    if db_path.exists():
        db_path.unlink()
    con.execute(f"ATTACH '{db_path}' AS out")
    con.execute("CREATE TABLE out.foods AS SELECT * FROM foods")
    con.execute("DETACH out")

    # Fallback bundle: shortest-named matches per common keyword, deduped.
    rows, seen = [], set()
    cols = ["id", "name", "category", *NUTRIENTS.values()]
    for keyword in FALLBACK_KEYWORDS:
        found = con.execute(
            f"SELECT {', '.join(cols)} FROM foods "
            "WHERE lower(name) LIKE ? AND protein_g IS NOT NULL "
            "ORDER BY length(name) LIMIT 12",
            [f"%{keyword}%"],
        ).fetchall()
        for row in found:
            if row[0] not in seen:
                seen.add(row[0])
                rows.append(dict(zip(cols, row)))
    FALLBACK_JSON.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")

    print(f"foods imported: {count} (with protein data: {with_protein})")
    print(f"parquet: {parquet_path} ({parquet_path.stat().st_size} bytes)")
    print(f"duckdb:  {db_path} ({db_path.stat().st_size} bytes)")
    print(f"fallback foods: {len(rows)} -> {FALLBACK_JSON} ({FALLBACK_JSON.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
