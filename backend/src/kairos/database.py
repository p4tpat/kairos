import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session

# Define SQLite Database URL. Default to kairos.db in current working directory.
DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./kairos.db")

# check_same_thread=False is required for SQLite when accessed by multi-threaded FastAPI / C++ context.
connect_args = {}
if DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False

engine = create_engine(DATABASE_URL, connect_args=connect_args)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    """FastAPI Dependency yielding database session."""
    db: Session = SessionLocal()
    try:
        yield db
    finally:
        db.close()
