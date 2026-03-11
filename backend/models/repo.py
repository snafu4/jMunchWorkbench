from pydantic import BaseModel
from typing import Optional
from enum import Enum


class IndexStatus(str, Enum):
    none = "none"
    indexing = "indexing"
    ready = "ready"
    error = "error"


class Repo(BaseModel):
    id: str
    path: str
    name: str
    code_status: IndexStatus = IndexStatus.none
    docs_status: IndexStatus = IndexStatus.none
    code_indexed_at: Optional[str] = None
    docs_indexed_at: Optional[str] = None


class RepoCreate(BaseModel):
    path: str
    name: Optional[str] = None
