import uuid
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor

from fastapi import APIRouter, HTTPException, BackgroundTasks

from models.run import RunRequest, RunResult, RunMode, RunStatus
from db.store import get_all_runs, get_run, save_run, get_repo
from services.baseline_runner import run_baseline
from services.jsuite_runner import run_jsuite

router = APIRouter(prefix="/runs", tags=["runs"])
_executor = ThreadPoolExecutor(max_workers=4)


def _execute_run(run_id: str, req: RunRequest, repo_path: str):
    """Background task: run the mode and persist results."""
    data = get_run(run_id)
    run = RunResult(**data)
    run.status = RunStatus.running
    save_run(run.model_dump())

    try:
        if req.mode == RunMode.baseline:
            answer, metrics, trace, context = run_baseline(
                repo_path=repo_path,
                prompt=req.prompt,
                model=req.model,
                temperature=req.temperature,
                max_tokens=req.max_tokens,
            )
        else:
            answer, metrics, trace, context = run_jsuite(
                repo_path=repo_path,
                prompt=req.prompt,
                model=req.model,
                temperature=req.temperature,
                max_tokens=req.max_tokens,
            )

        run.answer = answer
        run.metrics = metrics
        run.trace = trace
        run.context_sent = context
        run.status = RunStatus.complete
        run.completed_at = datetime.now(timezone.utc).isoformat()

    except Exception as e:
        run.status = RunStatus.error
        run.error = str(e)
        run.completed_at = datetime.now(timezone.utc).isoformat()

    save_run(run.model_dump())


@router.post("/", status_code=202)
def create_run(req: RunRequest, background_tasks: BackgroundTasks) -> RunResult:
    repo_data = get_repo(req.repo_id)
    if not repo_data:
        raise HTTPException(404, "Repo not found")

    run = RunResult(
        id=str(uuid.uuid4()),
        repo_id=req.repo_id,
        prompt=req.prompt,
        mode=req.mode,
        model=req.model,
        paired_run_id=req.paired_run_id,
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    save_run(run.model_dump())

    background_tasks.add_task(_execute_run, run.id, req, repo_data["path"])
    return run


@router.get("/")
def list_runs(repo_id: str | None = None) -> list[RunResult]:
    runs = [RunResult(**r) for r in get_all_runs()]
    if repo_id:
        runs = [r for r in runs if r.repo_id == repo_id]
    runs.sort(key=lambda r: r.created_at, reverse=True)
    return runs


@router.get("/{run_id}")
def get_run_detail(run_id: str) -> RunResult:
    data = get_run(run_id)
    if not data:
        raise HTTPException(404, "Run not found")
    return RunResult(**data)


@router.get("/compare/{run_a}/{run_b}")
def compare_runs(run_a: str, run_b: str) -> dict:
    """Return a delta summary for two paired runs."""
    a_data = get_run(run_a)
    b_data = get_run(run_b)
    if not a_data or not b_data:
        raise HTTPException(404, "One or both runs not found")

    a = RunResult(**a_data)
    b = RunResult(**b_data)

    if not a.metrics or not b.metrics:
        raise HTTPException(400, "Both runs must be complete with metrics")

    # Determine which is baseline and which is j Suite
    baseline = a if a.mode == RunMode.baseline else b
    jsuite = b if b.mode == RunMode.jsuite else a

    bm = baseline.metrics
    jm = jsuite.metrics

    token_saved = bm.total_tokens - jm.total_tokens
    token_pct = round((token_saved / bm.total_tokens) * 100, 1) if bm.total_tokens else 0
    latency_saved_ms = bm.latency_ms - jm.latency_ms
    latency_pct = round((latency_saved_ms / bm.latency_ms) * 100, 1) if bm.latency_ms else 0

    return {
        "baseline_run_id": baseline.id,
        "jsuite_run_id": jsuite.id,
        "prompt": baseline.prompt,
        "repo_id": baseline.repo_id,
        "tokens": {
            "baseline": bm.total_tokens,
            "jsuite": jm.total_tokens,
            "saved": token_saved,
            "percent_reduction": token_pct,
        },
        "latency_ms": {
            "baseline": bm.latency_ms,
            "jsuite": jm.latency_ms,
            "saved": round(latency_saved_ms, 1),
            "percent_speedup": latency_pct,
        },
        "retrieval": {
            "baseline_files_opened": bm.files_opened,
            "jsuite_symbols_retrieved": jm.symbols_retrieved,
            "jsuite_sections_retrieved": jm.sections_retrieved,
            "jmri_tokens_saved": jm.tokens_saved,
            "jmri_cost_avoided": jm.cost_avoided,
        },
    }
