import os
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, Session

# Define SQLite Database URL with fixed absolute path to project root kairos.db.
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
DEFAULT_DB_PATH = os.path.join(BASE_DIR, "kairos.db")
DATABASE_URL = os.environ.get("DATABASE_URL", f"sqlite:///{DEFAULT_DB_PATH}")

# check_same_thread=False is required for SQLite when accessed by multi-threaded FastAPI / C++ context.
connect_args = {}
if DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False

engine = create_engine(DATABASE_URL, connect_args=connect_args)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def ensure_schema_up_to_date(bind_engine=engine) -> None:
    """
    Apply lightweight idempotent schema upgrades for existing SQLite databases
    without requiring Alembic migrations.
    """
    inspector = inspect(bind_engine)
    if "users" not in inspector.get_table_names():
        return
    user_cols = {col["name"] for col in inspector.get_columns("users")}
    if "must_change_password" not in user_cols:
        with bind_engine.begin() as conn:
            conn.execute(
                text(
                    "ALTER TABLE users ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT 0"
                )
            )


def get_db():
    """FastAPI Dependency yielding database session."""
    db: Session = SessionLocal()
    try:
        yield db
    finally:
        db.close()
