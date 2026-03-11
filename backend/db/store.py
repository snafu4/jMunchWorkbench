import json
import threading
from pathlib import Path
from typing import Any

from config import REPOS_FILE, RUNS_FILE


_lock = threading.Lock()


def _read(path: Path) -> dict:
    if not path.exists():
        return {}
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def _write(path: Path, data: dict) -> None:
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


# ── Repos ──────────────────────────────────────────────────────────────────

def get_all_repos() -> list[dict]:
    with _lock:
        data = _read(REPOS_FILE)
    return list(data.values())


def get_repo(repo_id: str) -> dict | None:
    with _lock:
        data = _read(REPOS_FILE)
    return data.get(repo_id)


def save_repo(repo: dict) -> None:
    with _lock:
        data = _read(REPOS_FILE)
        data[repo["id"]] = repo
        _write(REPOS_FILE, data)


def delete_repo(repo_id: str) -> None:
    with _lock:
        data = _read(REPOS_FILE)
        data.pop(repo_id, None)
        _write(REPOS_FILE, data)


# ── Runs ───────────────────────────────────────────────────────────────────

def get_all_runs() -> list[dict]:
    with _lock:
        data = _read(RUNS_FILE)
    return list(data.values())


def get_run(run_id: str) -> dict | None:
    with _lock:
        data = _read(RUNS_FILE)
    return data.get(run_id)


def save_run(run: dict) -> None:
    with _lock:
        data = _read(RUNS_FILE)
        data[run["id"]] = run
        _write(RUNS_FILE, data)
