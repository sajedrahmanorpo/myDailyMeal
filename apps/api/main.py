"""Vercel entrypoint for the DailyMeal API.

Vercel's Python runtime detects the FastAPI `app` instance in a root
entrypoint file (main.py). Locally and in Docker the same app is served
by uvicorn as `app.main:app`; this module only re-exports it so both
routes run identical code. The food data ships beside this file as
foods.parquet (see app/main.py `_find_parquet`).
"""
from app.main import app

__all__ = ["app"]
