import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, HTTPException

from models.repo import Repo, RepoCreate, IndexStatus
from db.store import get_all_repos, get_repo, save_repo, delete_repo
from services.mcp_client import MCPClient
from config import JCODEMUNCH_CMD, JDOCMUNCH_CMD

router = APIRouter(prefix="/repos", tags=["repos"])


@router.get("/")
def list_repos() -> list[Repo]:
    return [Repo(**r) for r in get_all_repos()]


@router.post("/", status_code=201)
def create_repo(body: RepoCreate) -> Repo:
    path = Path(body.path)
    if not path.exists():
        raise HTTPException(400, f"Path does not exist: {body.path}")
    if not path.is_dir():
        raise HTTPException(400, f"Path is not a directory: {body.path}")

    repo = Repo(
        id=str(uuid.uuid4()),
        path=str(path.resolve()),
        name=body.name or path.name,
    )
    save_repo(repo.model_dump())
    return repo


@router.get("/{repo_id}")
def get_repo_detail(repo_id: str) -> Repo:
    data = get_repo(repo_id)
    if not data:
        raise HTTPException(404, "Repo not found")
    return Repo(**data)


@router.delete("/{repo_id}", status_code=204)
def remove_repo(repo_id: str):
    if not get_repo(repo_id):
        raise HTTPException(404, "Repo not found")
    delete_repo(repo_id)


@router.post("/{repo_id}/index/code")
def index_code(repo_id: str) -> Repo:
    data = get_repo(repo_id)
    if not data:
        raise HTTPException(404, "Repo not found")
    repo = Repo(**data)

    # Mark as indexing
    repo.code_status = IndexStatus.indexing
    save_repo(repo.model_dump())

    try:
        with MCPClient(JCODEMUNCH_CMD) as mcp:
            mcp.call_tool("index_folder", {"path": repo.path})
        repo.code_status = IndexStatus.ready
        repo.code_indexed_at = datetime.now(timezone.utc).isoformat()
    except Exception as e:
        repo.code_status = IndexStatus.error
        save_repo(repo.model_dump())
        raise HTTPException(500, f"Code indexing failed: {e}")

    save_repo(repo.model_dump())
    return repo


@router.post("/{repo_id}/index/docs")
def index_docs(repo_id: str) -> Repo:
    data = get_repo(repo_id)
    if not data:
        raise HTTPException(404, "Repo not found")
    repo = Repo(**data)

    repo.docs_status = IndexStatus.indexing
    save_repo(repo.model_dump())

    try:
        with MCPClient(JDOCMUNCH_CMD) as mcp:
            mcp.call_tool("index_local", {"path": repo.path})
        repo.docs_status = IndexStatus.ready
        repo.docs_indexed_at = datetime.now(timezone.utc).isoformat()
    except Exception as e:
        repo.docs_status = IndexStatus.error
        save_repo(repo.model_dump())
        raise HTTPException(500, f"Docs indexing failed: {e}")

    save_repo(repo.model_dump())
    return repo
