from __future__ import annotations

import os
from pathlib import Path
from typing import Dict, Optional

REPO_ROOT = Path(__file__).resolve().parents[3]


def read_dotenv(filename: str = ".env") -> Dict[str, str]:
    """Parse key=value pairs from the repository root .env file."""
    env_map: Dict[str, str] = {}
    env_file = REPO_ROOT / filename
    if not env_file.exists():
        return env_map
    try:
        for line in env_file.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or "=" not in stripped:
                continue
            key, val = stripped.split("=", 1)
            cleaned_key = key.strip()
            if cleaned_key:
                env_map[cleaned_key] = val.strip().strip('"').strip("'")
    except Exception:
        pass
    return env_map


def get_config_value(
    key: str,
    default: Optional[str] = None,
    *,
    allow_dotenv_in_tests: bool = False,
) -> Optional[str]:
    """
    Resolve a runtime setting from os.environ first, falling back to root .env
    for native/non-devenv launches while keeping pytest isolated unless opted in.
    """
    env_val = os.environ.get(key)
    if env_val is not None and env_val.strip() != "":
        return env_val.strip()

    in_pytest = "PYTEST_CURRENT_TEST" in os.environ
    if not in_pytest or allow_dotenv_in_tests:
        dotenv_val = read_dotenv().get(key)
        if dotenv_val is not None and dotenv_val.strip() != "":
            return dotenv_val.strip()

    return default
