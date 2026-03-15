from pydantic import BaseModel
from typing import Optional, Any
from enum import Enum


class RunMode(str, Enum):
    baseline = "baseline"
    jsuite = "jsuite"


class RunStatus(str, Enum):
    pending = "pending"
    running = "running"
    complete = "complete"
    error = "error"


class TraceStep(BaseModel):
    step: int
    kind: str          # "tool_call" | "tool_result" | "model_turn" | "jmri_discover" | "jmri_search" | "jmri_retrieve" | "jmri_metadata"
    label: str
    detail: Optional[Any] = None   # tool args, returned IDs, _meta, etc.
    tokens: Optional[int] = None
    timing_ms: Optional[float] = None


class Metrics(BaseModel):
    input_tokens: int = 0
    output_tokens: int = 0
    total_tokens: int = 0
    latency_ms: float = 0.0
    tool_calls: int = 0
    files_opened: int = 0
    symbols_retrieved: int = 0
    sections_retrieved: int = 0
    # jMRI _meta fields (j Suite only)
    tokens_saved: Optional[int] = None
    cost_avoided: Optional[float] = None
    retrieval_timing_ms: Optional[float] = None
    retrieved_content_tokens: Optional[int] = None  # approx tokens in jMRI tool responses


class RunRequest(BaseModel):
    repo_id: str
    prompt: str
    mode: RunMode
    model: str = "claude-sonnet-4-6"
    temperature: float = 0.0
    max_tokens: int = 4096
    # optional pairing: link this run to a prior run of the other mode
    paired_run_id: Optional[str] = None


class RunResult(BaseModel):
    id: str
    repo_id: str
    prompt: str
    mode: RunMode
    status: RunStatus = RunStatus.pending
    model: str
    answer: Optional[str] = None
    metrics: Optional[Metrics] = None
    trace: list[TraceStep] = []
    context_sent: Optional[str] = None   # raw context payload for viewer
    paired_run_id: Optional[str] = None
    created_at: str
    completed_at: Optional[str] = None
    error: Optional[str] = None
