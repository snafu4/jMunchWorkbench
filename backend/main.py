import sys
from pathlib import Path

# ensure backend/ is on the path so relative imports work
sys.path.insert(0, str(Path(__file__).parent))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers.repos import router as repos_router
from routers.runs import router as runs_router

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
