"""
Baseline run: Claude with naive file-system tools only.
No jMRI, no jCodeMunch, no jDocMunch.
Instruments every tool call for fair metrics comparison.
"""
import os
import time
import json
import fnmatch
from pathlib import Path
from typing import Any

from config import DEFAULT_MAX_TOKENS, MAX_FILE_SIZE_BYTES, MAX_BASELINE_FILES
from services.claude_client import create_claude_client
from models.run import TraceStep, Metrics
from services.metrics_collector import collect_from_usage

# ── Tool definitions ──────────────────────────────────────────────────────

BASELINE_TOOLS = [
    {
        "name": "list_files",
        "description": (
            "List files and directories inside a path within the repo. "
            "Returns names only, not contents."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "path": {
                    "type": "string",
                    "description": "Relative path within the repo root to list. Use '.' for root."
                },
                "pattern": {
                    "type": "string",
                    "description": "Optional glob pattern to filter results, e.g. '*.py'",
                }
            },
            "required": ["path"]
        }
    },
    {
        "name": "read_file",
        "description": (
            "Read the full contents of a file within the repo. "
            f"Files larger than {MAX_FILE_SIZE_BYTES} bytes are truncated."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "path": {
                    "type": "string",
                    "description": "Relative path to the file from the repo root."
                }
            },
            "required": ["path"]
        }
    },
    {
        "name": "grep_repo",
        "description": "Search for a string or pattern in files across the repo.",
        "input_schema": {
            "type": "object",
            "properties": {
                "pattern": {
                    "type": "string",
                    "description": "String to search for (case-insensitive substring match)."
                },
                "file_pattern": {
                    "type": "string",
                    "description": "Optional glob to limit which files are searched, e.g. '*.py'."
                }
            },
            "required": ["pattern"]
        }
    }
]

# ── Tool executors ────────────────────────────────────────────────────────

def _list_files(repo_path: Path, path: str, pattern: str | None) -> str:
    target = (repo_path / path).resolve()
    if not str(target).startswith(str(repo_path.resolve())):
        return "Error: path escapes repo root"
    if not target.exists():
        return f"Error: path does not exist: {path}"
    if target.is_file():
        return f"'{path}' is a file, not a directory"

    entries = []
    for entry in sorted(target.iterdir()):
        name = entry.name
        if pattern and not fnmatch.fnmatch(name, pattern):
            continue
        suffix = "/" if entry.is_dir() else ""
        entries.append(name + suffix)

    return "\n".join(entries) if entries else "(empty)"


def _read_file(repo_path: Path, path: str) -> str:
    target = (repo_path / path).resolve()
    if not str(target).startswith(str(repo_path.resolve())):
        return "Error: path escapes repo root"
    if not target.exists():
        return f"Error: file not found: {path}"
    if target.is_dir():
        return f"Error: '{path}' is a directory, use list_files"

    size = target.stat().st_size
    with open(target, "r", encoding="utf-8", errors="replace") as f:
        content = f.read(MAX_FILE_SIZE_BYTES)

    truncated = size > MAX_FILE_SIZE_BYTES
    header = f"# {path} ({size} bytes{', truncated' if truncated else ''})\n\n"
    return header + content


def _grep_repo(repo_path: Path, pattern: str, file_pattern: str | None) -> str:
    results = []
    root = repo_path.resolve()

    for fpath in sorted(root.rglob("*")):
        if not fpath.is_file():
            continue
        rel = str(fpath.relative_to(root))
        if file_pattern and not fnmatch.fnmatch(fpath.name, file_pattern):
            continue
        # skip binary/large files
        if fpath.stat().st_size > MAX_FILE_SIZE_BYTES * 2:
            continue
        try:
            text = fpath.read_text(encoding="utf-8", errors="replace")
        except Exception:
            continue

        for i, line in enumerate(text.splitlines(), 1):
            if pattern.lower() in line.lower():
                results.append(f"{rel}:{i}: {line.rstrip()}")
        if len(results) > 100:
            results.append("... (truncated at 100 matches)")
            break

    return "\n".join(results) if results else "No matches found."


def _execute_tool(repo_path: Path, name: str, inp: dict) -> str:
    if name == "list_files":
        return _list_files(repo_path, inp.get("path", "."), inp.get("pattern"))
    elif name == "read_file":
        return _read_file(repo_path, inp["path"])
    elif name == "grep_repo":
        return _grep_repo(repo_path, inp["pattern"], inp.get("file_pattern"))
    return f"Unknown tool: {name}"


# ── Runner ────────────────────────────────────────────────────────────────

def run_baseline(
    repo_path: str,
    prompt: str,
    model: str,
    temperature: float,
    max_tokens: int,
) -> tuple[str, Metrics, list[TraceStep], str]:
    """
    Returns (answer, metrics, trace, context_sent).
    """
    client = create_claude_client(repo_path=repo_path)
    repo = Path(repo_path)

    system = (
        "You are an expert software engineer answering questions about a code repository. "
        "Use the provided tools to explore the repository and find the answer. "
        f"The repository root is: {repo_path}"
    )

    messages: list[dict] = [{"role": "user", "content": prompt}]
    trace: list[TraceStep] = []
    step = 0
    files_opened = 0
    tool_calls_total = 0
    all_meta: list[dict] = []
    context_parts: list[str] = []

    t_start = time.perf_counter()
    total_input_tokens = 0
    total_output_tokens = 0
    final_answer = ""

    while True:
        response = client.messages.create(
            model=model,
            max_tokens=max_tokens,
            temperature=temperature,
            system=system,
            tools=BASELINE_TOOLS,
            messages=messages,
        )

        usage = response.usage
        total_input_tokens += usage.input_tokens
        total_output_tokens += usage.output_tokens

        step += 1
        trace.append(TraceStep(
            step=step,
            kind="model_turn",
            label=f"Model response (stop={response.stop_reason})",
            tokens=usage.input_tokens + usage.output_tokens,
        ))

        # collect text content
        text_blocks = [b.text for b in response.content if hasattr(b, "text")]
        if text_blocks:
            final_answer = "\n".join(text_blocks)

        if response.stop_reason == "end_turn":
            break

        if response.stop_reason != "tool_use":
            break

        # process tool calls
        tool_results = []
        for block in response.content:
            if block.type != "tool_use":
                continue

            tool_calls_total += 1
            tool_name = block.name
            tool_input = block.input

            step += 1
            trace.append(TraceStep(
                step=step,
                kind="tool_call",
                label=f"Tool: {tool_name}",
                detail=tool_input,
            ))

            result_text = _execute_tool(repo, tool_name, tool_input)

            if tool_name == "read_file":
                files_opened += 1
                context_parts.append(f"[FILE: {tool_input.get('path')}]\n{result_text}")

            step += 1
            trace.append(TraceStep(
                step=step,
                kind="tool_result",
                label=f"Result: {tool_name}",
                detail=result_text[:500] + ("..." if len(result_text) > 500 else ""),
            ))

            tool_results.append({
                "type": "tool_result",
                "tool_use_id": block.id,
                "content": result_text,
            })

        # append assistant turn + tool results
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})

        if files_opened >= MAX_BASELINE_FILES:
            # inject a soft stop signal
            messages.append({
                "role": "user",
                "content": f"You have opened {files_opened} files. Please synthesize your answer now."
            })
            break

    elapsed_ms = (time.perf_counter() - t_start) * 1000
    metrics = Metrics(
        input_tokens=total_input_tokens,
        output_tokens=total_output_tokens,
        total_tokens=total_input_tokens + total_output_tokens,
        latency_ms=round(elapsed_ms, 1),
        tool_calls=tool_calls_total,
        files_opened=files_opened,
    )

    context_sent = "\n\n---\n\n".join(context_parts) if context_parts else "(no files read)"
    return final_answer, metrics, trace, context_sent
