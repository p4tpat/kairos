import pytest
from fastapi.testclient import TestClient
from kairos.main import app
from kairos.models import Base
from kairos.database import engine


@pytest.fixture(autouse=True)
def clean_db():
    # Recreate tables for tests
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


def test_graphql_endpoint_queries_and_mutations():
    client = TestClient(app)

    # 1. Query modalities (should be empty initially)
    query = """
    query {
      modalities {
        id
        label
      }
    }
    """
    res = client.post("/graphql", json={"query": query})
    assert res.status_code == 200
    data = res.json()
    assert "errors" not in data
    assert data["data"]["modalities"] == []

    # 2. Create a modality via mutation
    mutation = """
    mutation {
      createModality(label: "Lecture") {
        id
        label
      }
    }
    """
    res = client.post("/graphql", json={"query": mutation})
    assert res.status_code == 200
    data = res.json()
    assert "errors" not in data
    modality = data["data"]["createModality"]
    assert modality["label"] == "Lecture"
    assert modality["id"] is not None

    # 3. Query modalities again to check persistence
    res = client.post("/graphql", json={"query": query})
    assert res.status_code == 200
    data = res.json()
    assert "errors" not in data
    modalities = data["data"]["modalities"]
    assert len(modalities) == 1
    assert modalities[0]["label"] == "Lecture"
    assert modalities[0]["id"] == modality["id"]
