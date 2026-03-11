import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

# Anthropic
ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
DEFAULT_MODEL = "claude-sonnet-4-6"
DEFAULT_TEMPERATURE = 0.0
DEFAULT_MAX_TOKENS = 4096

# Storage
DATA_DIR = Path(__file__).parent / "data"
DATA_DIR.mkdir(exist_ok=True)
REPOS_FILE = DATA_DIR / "repos.json"
RUNS_FILE = DATA_DIR / "runs.json"

# MCP server commands — read from env or fall back to npx invocations
JCODEMUNCH_CMD = os.environ.get(
    "JCODEMUNCH_CMD",
    "npx -y jcodemunch-mcp"
).split()

JDOCMUNCH_CMD = os.environ.get(
    "JDOCMUNCH_CMD",
    "npx -y jdocmunch-mcp"
).split()

# Baseline naive tools config
MAX_FILE_SIZE_BYTES = 50_000   # cap single file reads in baseline
MAX_BASELINE_FILES = 20        # cap total files opened in baseline
