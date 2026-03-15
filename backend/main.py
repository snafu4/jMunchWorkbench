import sys
from pathlib import Path

# ensure backend/ is on the path so relative imports work
sys.path.insert(0, str(Path(__file__).parent))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers.repos import router as repos_router
from routers.runs import router as runs_router
from config import JCODEMUNCH_CMD, JDOCMUNCH_CMD
from services.mcp_client import MCPClient

app = FastAPI(title="MunchBench API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(repos_router)
app.include_router(runs_router)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/health/mcp")
def health_mcp():
    """Probe both MCP servers and report tool counts + list_repos response."""
    results = {}
    for label, cmd in [("jcodemunch", JCODEMUNCH_CMD), ("jdocmunch", JDOCMUNCH_CMD)]:
        try:
            with MCPClient(cmd, timeout=15.0) as mcp:
                tools = mcp.list_tools()
                repos = mcp.call_tool("list_repos", {})
            results[label] = {
                "status": "ok",
                "tool_count": len(tools),
                "repos": repos,
            }
        except Exception as e:
            results[label] = {"status": "error", "detail": str(e)}
    overall = "ok" if all(v["status"] == "ok" for v in results.values()) else "degraded"
    return {"status": overall, "servers": results}
