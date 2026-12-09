from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_demo_ml_geser_tetap_valid():
    j = client.get("/demo/forecast-ml?geser_ke_terkini=true").json()
    assert j["status"] == "ok"
    assert j["horizon"]["awal"] > "2025-01-01"
