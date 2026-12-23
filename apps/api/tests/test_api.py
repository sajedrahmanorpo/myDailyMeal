import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

client = TestClient(app)


def test_health_reports_food_count():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"
    assert res.json()["foods"] > 1000


def test_search_chicken():
    res = client.get("/foods", params={"q": "chicken breast", "limit": 5})
    assert res.status_code == 200
    foods = res.json()["foods"]
    assert foods
    assert all("chicken" in f["name"].lower() for f in foods)


def test_high_protein_filter():
    res = client.get("/foods", params={"min_protein": 25, "sort": "protein_desc"})
    assert res.status_code == 200
    foods = res.json()["foods"]
    assert foods
    assert all(f["protein_g"] >= 25 for f in foods)
    assert foods[0]["protein_g"] >= foods[-1]["protein_g"]


def test_food_detail_and_404():
    first = client.get("/foods", params={"q": "egg", "limit": 1}).json()["foods"][0]
    res = client.get(f"/foods/{first['id']}")
    assert res.status_code == 200
    assert res.json()["id"] == first["id"]
    assert client.get("/foods/999999999").status_code == 404


def test_calculate_scales_by_grams():
    food = client.get("/foods", params={"q": "chicken breast", "limit": 1}).json()["foods"][0]
    res = client.post("/meal-plans/calculate",
                      json={"items": [{"food_id": food["id"], "grams": 150}]})
    assert res.status_code == 200
    body = res.json()
    expected = round(food["protein_g"] * 1.5, 2)
    assert body["items"][0]["nutrition"]["protein_g"] == expected
    assert body["totals"]["protein_g"] == expected


def test_calculate_unknown_food():
    res = client.post("/meal-plans/calculate",
                      json={"items": [{"food_id": 999999999, "grams": 100}]})
    assert res.status_code == 404
