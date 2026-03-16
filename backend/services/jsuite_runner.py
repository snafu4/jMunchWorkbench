"""
j Suite run: Claude with jCodeMunch + jDocMunch tools exposed via MCP.
Retrieval follows jMRI flow — discover → search → retrieve — and
_meta fields are captured for every response.
"""
import time
import json
from pathlib import Path
from typing import Any

from config import JCODEMUNCH_CMD, JDOCMUNCH_CMD
from services.claude_client import create_claude_client
from models.run import TraceStep, Metrics
from services.mcp_client import MCPClient
from services.metrics_collector import collect_from_usage, merge_jmri_meta

# jMRI operation name mapping for trace labelling
_JMRI_OPS = {
    # discover
    "list_repos": "jmri_discover",
    # search
    "search_symbols": "jmri_search",
    "search_sections": "jmri_search",
    "search_text": "jmri_search",
    # retrieve
    "get_symbol": "jmri_retrieve",
    "get_symbols": "jmri_retrieve",
    "get_section": "jmri_retrieve",
    "get_sections": "jmri_retrieve",
    "get_file_content": "jmri_retrieve",
    "get_file_outline": "jmri_retrieve",
    "get_repo_outline": "jmri_retrieve",
    # metadata
    "get_document_outline": "jmri_metadata",
    "get_toc": "jmri_metadata",
    "get_toc_tree": "jmri_metadata",
    # index ops
    "index_folder": "tool_call",
    "index_repo": "tool_call",
    "index_local": "tool_call",
    "invalidate_cache": "tool_call",
}


def _jmri_kind(tool_name: str) -> str:
    return _JMRI_OPS.get(tool_name, "tool_call")


def _extract_meta(result: Any) -> dict | None:
    """Pull _meta from a tool result if present."""
    if isinstance(result, dict):
        return result.get("_meta") or result.get("meta")
    return None


def _normalize_tool(t: dict, prefix: str) -> dict:
    """
    Normalize an MCP tool schema for the Claude API.
    - Renames inputSchema (MCP camelCase) -> input_schema (Claude snake_case)
    - Prefixes name to avoid collisions across servers
    """
    out = {**t, "name": f"{prefix}{t['name']}"}
    if "inputSchema" in out and "input_schema" not in out:
        out["input_schema"] = out.pop("inputSchema")
    return out


def _build_tool_list(code_tools: list[dict], doc_tools: list[dict]) -> list[dict]:
    """
    Merge tool schemas from both MCP servers into a single list for Claude.
    Prefix names to avoid collisions (code__ / docs__).
    """
    tools = []
    for t in code_tools:
        tools.append(_normalize_tool(t, "code__"))
    for t in doc_tools:
        tools.append(_normalize_tool(t, "docs__"))
    return tools


def run_jsuite(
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

    with MCPClient(JCODEMUNCH_CMD) as code_mcp, MCPClient(JDOCMUNCH_CMD) as doc_mcp:

        # discover available tools from both servers
        code_tools = code_mcp.list_tools()
        doc_tools = doc_mcp.list_tools()
        all_tools = _build_tool_list(code_tools, doc_tools)

        system = (
            "You are an expert software engineer answering questions about a code repository "
            "using precision retrieval tools. Follow the jMRI retrieval pattern:\n"
            "1. discover() — call list_repos (prefixed code__ or docs__) to see indexed sources\n"
            "2. search() — use search_symbols or search_sections to find relevant IDs\n"
            "3. retrieve() — use get_symbol or get_section with the stable IDs returned by search\n"
            "4. metadata() — use outline/TOC tools if you need structural context\n\n"
            "Retrieve only what you need. Do NOT read whole files. "
            "Each search returns stable IDs — always use those IDs for retrieval.\n"
            f"Repository root: {repo_path}"
        )

        messages: list[dict] = [{"role": "user", "content": prompt}]
        trace: list[TraceStep] = []
        step = 0
        symbols_retrieved = 0
        sections_retrieved = 0
        tool_calls_total = 0
        retrieved_content_chars = 0  # sum of jMRI retrieve response sizes
        meta_fields: list[dict] = []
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
                tools=all_tools,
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

            text_blocks = [b.text for b in response.content if hasattr(b, "text")]
            if text_blocks:
                final_answer = "\n".join(text_blocks)

            if response.stop_reason == "end_turn":
                break
            if response.stop_reason != "tool_use":
                break

            tool_results = []
            for block in response.content:
                if block.type != "tool_use":
                    continue

                tool_calls_total += 1
                full_name: str = block.name
                tool_input: dict = block.input

                # Route to correct MCP server by prefix
                if full_name.startswith("code__"):
                    actual_name = full_name[6:]
                    mcp = code_mcp
                else:
                    actual_name = full_name[6:]  # docs__
                    mcp = doc_mcp

                jmri_kind = _jmri_kind(actual_name)

                step += 1
                trace.append(TraceStep(
                    step=step,
                    kind=jmri_kind,
                    label=f"{jmri_kind.upper().replace('_', ' ')}: {actual_name}",
                    detail=tool_input,
                ))

                t_tool = time.perf_counter()
                try:
                    result = mcp.call_tool(actual_name, tool_input)
                except Exception as e:
                    result = {"error": str(e)}
                tool_ms = (time.perf_counter() - t_tool) * 1000

                # capture _meta
                meta = _extract_meta(result)
                if meta:
                    meta_fields.append(meta)

                result_str = json.dumps(result) if isinstance(result, dict) else str(result)

                # count retrieval artifacts
                if jmri_kind == "jmri_retrieve":
                    retrieved_content_chars += len(result_str)
                    if "symbol" in actual_name:
                        symbols_retrieved += 1
                    elif "section" in actual_name:
                        sections_retrieved += 1
                    context_parts.append(
                        f"[{actual_name.upper()} via jMRI]\n"
                        + (json.dumps(result, indent=2)[:2000] if isinstance(result, dict)
                           else str(result)[:2000])
                    )

                step += 1
                trace.append(TraceStep(
                    step=step,
                    kind="tool_result",
                    label=f"Result: {actual_name}",
                    detail={
                        "preview": result_str[:500] + ("..." if len(result_str) > 500 else ""),
                        "_meta": meta,
                    },
                    timing_ms=round(tool_ms, 1),
                ))

                tool_results.append({
                    "type": "tool_result",
                    "tool_use_id": block.id,
                    "content": result_str,
                })

            messages.append({"role": "assistant", "content": response.content})
            messages.append({"role": "user", "content": tool_results})

    elapsed_ms = (time.perf_counter() - t_start) * 1000
    retrieved_content_tokens = retrieved_content_chars // 4  # ~4 chars per token
    metrics = Metrics(
        input_tokens=total_input_tokens,
        output_tokens=total_output_tokens,
        total_tokens=total_input_tokens + total_output_tokens,
        latency_ms=round(elapsed_ms, 1),
        tool_calls=tool_calls_total,
        symbols_retrieved=symbols_retrieved,
        sections_retrieved=sections_retrieved,
        retrieved_content_tokens=retrieved_content_tokens if retrieved_content_tokens else None,
    )
    metrics = merge_jmri_meta(metrics, meta_fields)

    context_sent = "\n\n---\n\n".join(context_parts) if context_parts else "(no artifacts retrieved)"
    return final_answer, metrics, trace, context_sent
