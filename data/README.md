# DailyMeal food data

## Current source

- **Dataset:** USDA FoodData Central, SR Legacy (Standard Reference Legacy
  Release), April 2018 data
- **Downloaded from:** https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip
- **Downloaded on:** 2026-12-23
- **Archive SHA-256:** `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0`
- **Licence:** Work of the United States Government, public domain
  (17 U.S.C. § 105). Attribution to USDA Agricultural Research Service,
  FoodData Central; no USDA endorsement implied.
- **Imported:** 7,793 foods, all 7,793 with protein data. Nutrient amounts
  are per 100 g, as published: protein, energy (kcal), carbohydrate by
  difference, total lipid (fat), total dietary fiber, total sugars,
  sodium (mg). No values were invented or edited; missing nutrients stay
  empty.

Why SR Legacy first: it is the ingredient-level reference set (chicken
breast, lentils, rice…), small enough to ship whole, and it proves the
own-API design. The provider's own data file can replace it later.

## Processed files (generated, not committed)

The binary outputs are not committed to git; the import script below
regenerates all of them:

- `processed/foods.parquet` — the wide food table the API reads
- `processed/dailymeal.duckdb` — the same table as a DuckDB database
- `../apps/api/foods.parquet` — copy bundled with the API for hosting
- `../apps/web/public/fallback-foods.json` — 378 common foods from the same
  table, bundled so the hosted frontend works when the API is offline
  (this JSON is committed)

Raw downloads land in `data/raw/` and are gitignored.

## Rebuild or swap the source

```bash
# Fresh USDA download
python data/import_food_data.py --download

# A FoodData Central-layout zip you already have
python data/import_food_data.py --zip path/to/file.zip

# An extracted folder of CSVs
python data/import_food_data.py --dir path/to/csv-folder
```

To use the original provider's file instead: if it follows the FoodData
Central CSV layout (`food.csv`, `food_category.csv`, `food_nutrient.csv`),
the commands above work as-is. If its layout differs, adjust the nutrient
id map and column names at the top of `import_food_data.py` — the output
table shape stays the same, so the API and frontend do not change.
