import pytest
from fastapi.testclient import TestClient


@pytest.fixture(autouse=True)
def safe_settings(tmp_path, monkeypatch):
    """Tests use a throwaway database and never call a real LLM."""
    monkeypatch.setenv("RECOVERY_DB", str(tmp_path / "test.db"))
    monkeypatch.delenv("RECOVERY_USE_LLM", raising=False)


@pytest.fixture
def client():
    from app.main import app
    return TestClient(app)
