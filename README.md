# jMunchWorkbench

**Independent validation harness for jCodemunch + jDocMunch token savings claims.**

> **This project is unsupported. Pull requests will not be reviewed or merged. Issues will not be answered or acted on. Use it, fork it, or ignore it — but don't expect maintenance.**

---

## The problem this solves

Anthropic publishes RULER benchmark results showing how well their models handle long contexts. At 1 million tokens, Claude Opus scores **78.3%**.

![Anthropic RULER benchmark — context reliability vs. token count](docs/context-reliability.jpg)

You can pay **$5 per million tokens** for a 78.3% chance the model actually uses what you sent.

**Or** you can send 480 tokens at 96% retrieval precision using [jCodemunch](https://github.com/jgravelle/jcodemunch-mcp) + [jDocMunch](https://github.com/jgravelle/jdocmunch-mcp).

The tradeoff isn't just cost. It's that long-context degradation is structural — the model's ability to locate and use a specific fact falls off as context grows, regardless of how much you pay. jMRI sidesteps this entirely by never stuffing the context in the first place. Claude gets exactly the symbols and sections it asked for, nothing else.

This harness lets you measure that difference on your own code.

---

## What this is

jMunchWorkbench exists to let you verify the token efficiency claims made for [jcodemunch-mcp](https://github.com/jgravelle/jcodemunch-mcp) and [jdocmunch-mcp](https://github.com/jgravelle/jdocmunch-mcp) **on your own codebases, with your own prompts, right now**.

The benchmark numbers published for jMRI (1,979× token reduction on FastAPI, 96% retrieval precision) were produced on specific codebases with controlled queries. Those numbers may or may not reflect what you see on your code. This harness lets you find out.

Run the same Claude model, the same prompt, and the same repo in two modes:

| Mode | What Claude gets |
|------|-----------------|
| **Baseline** | `list_files`, `read_file`, `grep_repo` — naive file access |
| **j Suite** | All jCodemunch + jDocMunch MCP tools — jMRI structured retrieval |

When both runs finish, the UI shows you:

- **Tokens saved** — jMRI's `_meta` measurement of how many tokens full-file reads would have sent vs. what precision retrieval actually sent
- **Reduction ratio** — computed per-run from real response sizes, not borrowed from benchmarks
- **Cost avoided** — at $5/million input tokens
- **Latency delta** — wall-clock time for each mode
- **Both answers** — side by side, so you can judge quality yourself

There is no ground-truth scoring. Answer quality is your call.

---

## No support. No exceptions.

This repository does not accept contributions or support requests.

- **Pull requests** are closed without review.
- **Issues** are closed without response.
- **Discussions** are disabled.

If you find a bug, fix it in your fork. If you want a feature, add it. The code is straightforward FastAPI + React — it is meant to be read and modified, not maintained as a product.

---

## Setup

### Prerequisites

- Python 3.10+
- Node.js 18+
- `ANTHROPIC_API_KEY` (only required when using Anthropic API mode)
- jCodemunch and jDocMunch installed: `pip install jcodemunch-mcp jdocmunch-mcp`

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
echo "ANTHROPIC_API_KEY=sk-ant-..." > .env
uvicorn main:app --port 8000
```

To use a headless Claude backend instead of Anthropic's hosted API:

- **Claude-compatible HTTP backend**

```bash
cd backend
echo "CLAUDE_BACKEND_MODE=headless_http" >> .env
echo "CLAUDE_BACKEND_BASE_URL=http://localhost:8080" >> .env
echo "CLAUDE_BACKEND_API_KEY=headless" >> .env
```

- **Claude Code CLI headless mode** (no backend URL required)

```bash
cd backend
echo "CLAUDE_BACKEND_MODE=headless_cli" >> .env
# optional
echo "CLAUDE_CLI_CMD=claude" >> .env
echo "CLAUDE_CLI_TIMEOUT_S=300" >> .env
```

You can also force CLI headless mode per run without changing env by prefixing the model with `headless/`.
Example: `headless/sonnet`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Workflow

1. **Register a repo** — enter a local folder path in the left pane
2. **Index it** — click Index Code (jCodemunch) and/or Index Docs (jDocMunch)
3. **Enter a prompt** — or pick one of the presets
4. **Run Baseline** and **Run j Suite** — or **Rerun Both** for a clean paired comparison
5. **Read the results** — token savings, reduction ratio, both answers, full tool traces

---

## Architecture

```
jMunchWorkbench/
├── backend/                  # FastAPI — Python 3.10+
│   ├── main.py
│   ├── config.py
│   ├── routers/
│   │   ├── repos.py
│   │   └── runs.py
│   ├── services/
│   │   ├── baseline_runner.py
│   │   ├── jsuite_runner.py
│   │   ├── mcp_client.py
│   │   └── metrics_collector.py
│   ├── models/
│   │   └── run.py
│   └── db/
│       └── store.py
└── frontend/                 # React + TypeScript + Vite
    └── src/
        ├── App.tsx
        ├── api/client.ts
        └── components/
```

FastAPI docs auto-generated at `http://localhost:8000/docs`.

---

## Environment variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `ANTHROPIC_API_KEY` | — | Required when `CLAUDE_BACKEND_MODE=api` |
| `CLAUDE_BACKEND_MODE` | `api` | Claude connection mode: `api`, `headless_http`, or `headless_cli` |
| `CLAUDE_BACKEND_BASE_URL` | `http://localhost:8080` | Base URL for a Claude-compatible headless backend |
| `CLAUDE_BACKEND_API_KEY` | `ANTHROPIC_API_KEY` (or `headless`) | Auth token sent to headless backend |
| `CLAUDE_CLI_CMD` | `claude` | Claude Code CLI command used in `headless_cli` mode |
| `CLAUDE_CLI_TIMEOUT_S` | `300` | Timeout (seconds) for one Claude CLI request |
| `JCODEMUNCH_CMD` | `jcodemunch-mcp` | Override if using npx or a local path |
| `JDOCMUNCH_CMD` | `jdocmunch-mcp` | Override if using npx or a local path |
