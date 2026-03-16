"""Claude client factory with API and headless CLI support."""

from __future__ import annotations

import json
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import anthropic

from config import (
    ANTHROPIC_API_KEY,
    CLAUDE_BACKEND_API_KEY,
    CLAUDE_BACKEND_BASE_URL,
    CLAUDE_BACKEND_MODE,
    CLAUDE_CLI_CMD,
    CLAUDE_CLI_TIMEOUT_S,
)

_HEADLESS_MODEL_PREFIX = "headless/"


@dataclass
class _Usage:
    input_tokens: int
    output_tokens: int


@dataclass
class _TextBlock:
    text: str
    type: str = "text"


@dataclass
class _MessageResponse:
    content: list[_TextBlock]
    usage: _Usage
    stop_reason: str = "end_turn"


class _HeadlessCLIMessages:
    def __init__(self, repo_path: str | None = None):
        self.repo_path = Path(repo_path).resolve() if repo_path else None

    @staticmethod
    def _flatten_message_content(content: Any) -> str:
        if isinstance(content, str):
            return content
        if isinstance(content, list):
            parts = []
            for item in content:
                if isinstance(item, dict):
                    if "text" in item:
                        parts.append(str(item["text"]))
                    else:
                        parts.append(json.dumps(item, ensure_ascii=False))
                else:
                    parts.append(str(item))
            return "\n".join(parts)
        return str(content)

    def create(
        self,
        *,
        model: str,
        max_tokens: int,
        temperature: float,
        system: str,
        tools: list[dict],
        messages: list[dict],
    ) -> _MessageResponse:
        _ = (max_tokens, temperature, tools)  # maintained for signature compatibility

        actual_model = model[len(_HEADLESS_MODEL_PREFIX):] if model.startswith(_HEADLESS_MODEL_PREFIX) else model

        cmd = [CLAUDE_CLI_CMD, "--print", "--system-prompt", system, "-p", "-"]
        if actual_model:
            cmd.extend(["--model", actual_model])

        user_turns: list[str] = []
        for msg in messages:
            role = msg.get("role", "user")
            text = self._flatten_message_content(msg.get("content", ""))
            user_turns.append(f"[{role}]\n{text}")
        prompt = "\n\n".join(user_turns)

        cwd = str(self.repo_path) if self.repo_path else None
        proc = subprocess.run(
            cmd,
            input=prompt,
            capture_output=True,
            text=True,
            timeout=CLAUDE_CLI_TIMEOUT_S,
            check=False,
            encoding="utf-8",
            cwd=cwd,
        )

        if proc.returncode != 0:
            preview = (proc.stderr or proc.stdout or "")[:500]
            raise RuntimeError(f"Claude CLI failed (rc={proc.returncode}): {preview}")

        text = (proc.stdout or "").strip()
        if not text:
            raise RuntimeError("Claude CLI returned an empty response")

        in_tokens = max(1, len(prompt) // 4)
        out_tokens = max(1, len(text) // 4)
        return _MessageResponse(content=[_TextBlock(text=text)], usage=_Usage(in_tokens, out_tokens))


class _HeadlessCLIClient:
    def __init__(self, repo_path: str | None = None):
        self.messages = _HeadlessCLIMessages(repo_path=repo_path)


class _RouterMessages:
    def __init__(self, api_client: anthropic.Anthropic, cli_client: _HeadlessCLIClient):
        self._api_client = api_client
        self._cli_client = cli_client

    def create(self, **kwargs: Any):
        model = kwargs.get("model", "")

        if model.startswith(_HEADLESS_MODEL_PREFIX):
            return self._cli_client.messages.create(**kwargs)

        mode = CLAUDE_BACKEND_MODE
        if mode == "headless_cli":
            return self._cli_client.messages.create(**kwargs)

        return self._api_client.messages.create(**kwargs)


class _RouterClient:
    def __init__(self, api_client: anthropic.Anthropic, cli_client: _HeadlessCLIClient):
        self.messages = _RouterMessages(api_client=api_client, cli_client=cli_client)


def _create_api_client() -> anthropic.Anthropic:
    mode = CLAUDE_BACKEND_MODE
    if mode in {"headless", "headless_http"}:
        return anthropic.Anthropic(
            api_key=CLAUDE_BACKEND_API_KEY,
            base_url=CLAUDE_BACKEND_BASE_URL,
        )
    return anthropic.Anthropic(api_key=ANTHROPIC_API_KEY)


def _ensure_claude_cli_available() -> None:
    if shutil.which(CLAUDE_CLI_CMD) is None:
        raise RuntimeError(
            f"Claude CLI command '{CLAUDE_CLI_CMD}' not found in PATH. "
            "Install Claude Code CLI or switch to API mode."
        )


def create_claude_client(repo_path: str | None = None):
    """Create a Claude client.

    Supports:
    - API mode (default)
    - Headless HTTP mode via `CLAUDE_BACKEND_MODE=headless` or `headless_http`
    - Headless CLI mode via `CLAUDE_BACKEND_MODE=headless_cli`
    - Per-run CLI override by model prefix: `headless/<model-name>`
    """
    api_client = _create_api_client()
    cli_client = _HeadlessCLIClient(repo_path=repo_path)

    if CLAUDE_BACKEND_MODE == "headless_cli":
        _ensure_claude_cli_available()

    return _RouterClient(api_client=api_client, cli_client=cli_client)
