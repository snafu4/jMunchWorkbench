"""
Thin MCP stdio client.

Starts a jCodeMunch or jDocMunch server as a subprocess, speaks the
MCP JSON-RPC protocol over stdin/stdout, and exposes a simple
call_tool() interface.

Usage:
    with MCPClient(cmd=["npx", "-y", "jcodemunch-mcp"]) as client:
        result = client.call_tool("list_repos", {})
"""
import json
import subprocess
import threading
import time
from typing import Any


class MCPClient:
    def __init__(self, cmd: list[str], timeout: float = 30.0):
        self.cmd = cmd
        self.timeout = timeout
        self._proc: subprocess.Popen | None = None
        self._req_id = 0
        self._lock = threading.Lock()

    def __enter__(self):
        self.start()
        return self

    def __exit__(self, *_):
        self.stop()

    def start(self):
        self._proc = subprocess.Popen(
            self.cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
        )
        # Perform MCP initialization handshake
        self._initialize()

    def stop(self):
        if self._proc:
            try:
                self._proc.stdin.close()
                self._proc.terminate()
                self._proc.wait(timeout=5)
            except Exception:
                pass
            self._proc = None

    # ── Low-level RPC ─────────────────────────────────────────────────────

    def _next_id(self) -> int:
        self._req_id += 1
        return self._req_id

    def _send(self, method: str, params: dict) -> dict:
        req_id = self._next_id()
        request = {
            "jsonrpc": "2.0",
            "id": req_id,
            "method": method,
            "params": params,
        }
        payload = json.dumps(request) + "\n"
        with self._lock:
            self._proc.stdin.write(payload)
            self._proc.stdin.flush()
            return self._read_response(req_id)

    def _read_response(self, expected_id: int) -> dict:
        deadline = time.time() + self.timeout
        while time.time() < deadline:
            line = self._proc.stdout.readline()
            if not line:
                time.sleep(0.01)
                continue
            line = line.strip()
            if not line:
                continue
            try:
                msg = json.loads(line)
            except json.JSONDecodeError:
                continue
            # notifications have no "id" — skip them
            if "id" not in msg:
                continue
            if msg["id"] == expected_id:
                if "error" in msg:
                    raise RuntimeError(f"MCP error: {msg['error']}")
                return msg.get("result", {})
        raise TimeoutError(f"MCP response timed out for request {expected_id}")

    def _initialize(self):
        result = self._send("initialize", {
            "protocolVersion": "2024-11-05",
            "capabilities": {},
            "clientInfo": {"name": "munchbench", "version": "1.0"},
        })
        # send initialized notification (no response expected)
        notif = json.dumps({
            "jsonrpc": "2.0",
            "method": "notifications/initialized",
            "params": {},
        }) + "\n"
        self._proc.stdin.write(notif)
        self._proc.stdin.flush()
        return result

    # ── Public API ────────────────────────────────────────────────────────

    def list_tools(self) -> list[dict]:
        result = self._send("tools/list", {})
        return result.get("tools", [])

    def call_tool(self, name: str, arguments: dict) -> Any:
        result = self._send("tools/call", {
            "name": name,
            "arguments": arguments,
        })
        # MCP returns content array; extract text or return raw
        content = result.get("content", [])
        if len(content) == 1 and content[0].get("type") == "text":
            text = content[0]["text"]
            try:
                return json.loads(text)
            except json.JSONDecodeError:
                return text
        return content
