import { useState, useEffect, useRef } from "react";
import { api } from "./api/client";
import type { Repo, RunResult, RunMode, ComparisonSummary } from "./api/client";
import { RepoSelector } from "./components/RepoSelector";
import { ChatPane } from "./components/ChatPane";
import { ComparisonSummary as ComparisonSummaryCard } from "./components/ComparisonSummary";

const PRESET_PROMPTS = [
  "How does this app authenticate users?",
  "Where is the login callback handled?",
  "What function validates tokens?",
  "What docs explain local setup?",
  "What config controls the database connection?",
  "Where is OAuth implemented?",
  "How is session state stored?",
];

const POLL_INTERVAL = 2000;

export default function App() {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<Repo | null>(null);
  const [runs, setRuns] = useState<RunResult[]>([]);
  const [polling, setPolling] = useState<Set<string>>(new Set());
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("claude-sonnet-4-6");
  const [lastPrompt, setLastPrompt] = useState("");
  const [lastBaselineId, setLastBaselineId] = useState<string | null>(null);
  const [lastJSuiteId, setLastJSuiteId] = useState<string | null>(null);
  const [comparison, setComparison] = useState<ComparisonSummary | null>(null);
  const [running, setRunning] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    api.repos.list().then(setRepos).catch(console.error);
  }, []);

  // Poll pending/running runs
  useEffect(() => {
    if (polling.size === 0) {
      if (pollRef.current) clearInterval(pollRef.current);
      return;
    }
    pollRef.current = setInterval(async () => {
      const updated = new Set(polling);
      for (const id of Array.from(polling)) {
        try {
          const run = await api.runs.get(id);
          if (run.status === "complete" || run.status === "error") {
            updated.delete(id);
            setRuns((prev) => prev.map((r) => (r.id === id ? run : r)));
          }
        } catch {
          updated.delete(id);
        }
      }
      setPolling(updated);
    }, POLL_INTERVAL);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [polling]);

  // Auto-fetch comparison when both runs complete
  useEffect(() => {
    if (!lastBaselineId || !lastJSuiteId) return;
    const bRun = runs.find((r) => r.id === lastBaselineId);
    const jRun = runs.find((r) => r.id === lastJSuiteId);
    if (
      bRun?.status === "complete" &&
      jRun?.status === "complete" &&
      !polling.has(lastBaselineId) &&
      !polling.has(lastJSuiteId)
    ) {
      api.runs
        .compare(lastBaselineId, lastJSuiteId)
        .then(setComparison)
        .catch(console.error);
    }
  }, [runs, polling, lastBaselineId, lastJSuiteId]);

  async function startRun(mode: RunMode) {
    if (!selectedRepo || !prompt.trim()) return;
    setRunning(true);
    setComparison(null);
    try {
      const run = await api.runs.create({
        repo_id: selectedRepo.id,
        prompt: prompt.trim(),
        mode,
        model,
      });
      setRuns((prev) => [...prev, run]);
      setPolling((prev) => new Set([...prev, run.id]));
      setLastPrompt(prompt.trim());
      if (mode === "baseline") setLastBaselineId(run.id);
      else setLastJSuiteId(run.id);
    } catch (e) {
      console.error(e);
    } finally {
      setRunning(false);
    }
  }

  async function rerunBoth() {
    if (!selectedRepo || !lastPrompt) return;
    setPrompt(lastPrompt);
    setComparison(null);
    setRunning(true);
    try {
      const bRun = await api.runs.create({
        repo_id: selectedRepo.id,
        prompt: lastPrompt,
        mode: "baseline",
        model,
      });
      const jRun = await api.runs.create({
        repo_id: selectedRepo.id,
        prompt: lastPrompt,
        mode: "jsuite",
        model,
      });
      setRuns((prev) => [...prev, bRun, jRun]);
      setPolling((prev) => new Set([...prev, bRun.id, jRun.id]));
      setLastBaselineId(bRun.id);
      setLastJSuiteId(jRun.id);
    } catch (e) {
      console.error(e);
    } finally {
      setRunning(false);
    }
  }

  const repoRuns = runs.filter((r) => r.repo_id === selectedRepo?.id);

  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        background: "#0f172a",
        color: "#e2e8f0",
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        fontSize: 13,
        overflow: "hidden",
      }}
    >
      {/* Left Pane */}
      <div
        style={{
          width: 420,
          minWidth: 300,
          borderRight: "1px solid #1e293b",
          display: "flex",
          flexDirection: "column",
          padding: 16,
          gap: 12,
          overflowY: "auto",
        }}
      >
        <div style={{ fontWeight: 800, fontSize: 16, color: "#e2e8f0", letterSpacing: -0.5 }}>
          Munch<span style={{ color: "#6366f1" }}>Bench</span>
        </div>
        <div style={{ fontSize: 11, color: "#475569", marginTop: -8 }}>
          jMRI · jCodeMunch · jDocMunch comparison harness
        </div>

        <RepoSelector
          repos={repos}
          selected={selectedRepo}
          onSelect={setSelectedRepo}
          onReposChange={setRepos}
        />

        {/* Prompt input */}
        <div>
          <div style={{ fontWeight: 700, marginBottom: 6, fontSize: 13, color: "#94a3b8" }}>
            PROMPT
          </div>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask a question about the repo..."
            rows={4}
            style={{
              width: "100%",
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: 6,
              color: "#e2e8f0",
              padding: "8px 10px",
              fontSize: 13,
              resize: "vertical",
              outline: "none",
              boxSizing: "border-box",
              fontFamily: "inherit",
            }}
          />
        </div>

        {/* Presets */}
        <div>
          <div style={{ fontSize: 11, color: "#475569", marginBottom: 4 }}>PRESET PROMPTS</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {PRESET_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => setPrompt(p)}
                style={{
                  background: "none",
                  border: "1px solid #1e293b",
                  borderRadius: 4,
                  color: "#64748b",
                  padding: "3px 8px",
                  fontSize: 11,
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Model selector */}
        <div>
          <div style={{ fontSize: 11, color: "#475569", marginBottom: 4 }}>MODEL</div>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            style={{
              width: "100%",
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: 6,
              color: "#e2e8f0",
              padding: "5px 8px",
              fontSize: 12,
            }}
          >
            <option value="claude-sonnet-4-6">claude-sonnet-4-6</option>
            <option value="claude-haiku-4-5-20251001">claude-haiku-4-5-20251001</option>
            <option value="claude-opus-4-6">claude-opus-4-6</option>
          </select>
        </div>

        {/* Run controls */}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              onClick={() => startRun("baseline")}
              disabled={running || !selectedRepo || !prompt.trim()}
              style={{ ...runBtn, flex: 1, background: "#334155" }}
            >
              Run Baseline
            </button>
            <button
              onClick={() => startRun("jsuite")}
              disabled={running || !selectedRepo || !prompt.trim()}
              style={{ ...runBtn, flex: 1, background: "#4f46e5" }}
            >
              Run j Suite
            </button>
          </div>
          {lastPrompt && (
            <button
              onClick={rerunBoth}
              disabled={running || !selectedRepo}
              style={{
                ...runBtn,
                background: "#0f172a",
                border: "1px solid #6366f1",
                color: "#6366f1",
              }}
            >
              Rerun Both: &ldquo;{lastPrompt.slice(0, 40)}
              {lastPrompt.length > 40 ? "…" : ""}&rdquo;
            </button>
          )}
        </div>

        {/* Comparison summary */}
        {comparison && <ComparisonSummaryCard summary={comparison} />}
      </div>

      {/* Right Pane — Chat transcript */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          padding: "16px 20px",
          overflowY: "auto",
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 13, color: "#475569", marginBottom: 12 }}>
          RUN TRANSCRIPT
          {selectedRepo && (
            <span style={{ marginLeft: 8, color: "#334155" }}>— {selectedRepo.name}</span>
          )}
        </div>
        <ChatPane runs={repoRuns} polling={polling} />
      </div>
    </div>
  );
}

const runBtn: React.CSSProperties = {
  border: "none",
  borderRadius: 6,
  color: "#fff",
  padding: "8px 12px",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
  fontFamily: "inherit",
};
