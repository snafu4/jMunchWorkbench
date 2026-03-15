const BASE = "http://localhost:8000";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status}: ${text}`);
  }
  return res.json();
}

// ── Types ─────────────────────────────────────────────────────────────────

export type IndexStatus = "none" | "indexing" | "ready" | "error";

export interface Repo {
  id: string;
  path: string;
  name: string;
  code_status: IndexStatus;
  docs_status: IndexStatus;
  code_indexed_at?: string;
  docs_indexed_at?: string;
}

export type RunMode = "baseline" | "jsuite";
export type RunStatus = "pending" | "running" | "complete" | "error";

export interface TraceStep {
  step: number;
  kind: string;
  label: string;
  detail?: unknown;
  tokens?: number;
  timing_ms?: number;
}

export interface Metrics {
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  latency_ms: number;
  tool_calls: number;
  files_opened: number;
  symbols_retrieved: number;
  sections_retrieved: number;
  tokens_saved?: number;
  cost_avoided?: number;
  retrieval_timing_ms?: number;
  retrieved_content_tokens?: number;
}

export interface RunResult {
  id: string;
  repo_id: string;
  prompt: string;
  mode: RunMode;
  status: RunStatus;
  model: string;
  answer?: string;
  metrics?: Metrics;
  trace: TraceStep[];
  context_sent?: string;
  paired_run_id?: string;
  created_at: string;
  completed_at?: string;
  error?: string;
}

export interface ComparisonSummary {
  baseline_run_id: string;
  jsuite_run_id: string;
  prompt: string;
  repo_id: string;
  tokens: { baseline: number; jsuite: number; saved: number; percent_reduction: number };
  latency_ms: { baseline: number; jsuite: number; saved: number; percent_speedup: number };
  retrieval: {
    baseline_files_opened: number;
    jsuite_symbols_retrieved: number;
    jsuite_sections_retrieved: number;
    jmri_tokens_saved?: number;
    jmri_cost_avoided?: number;
  };
}

// ── Repos ─────────────────────────────────────────────────────────────────

export const api = {
  repos: {
    list: () => request<Repo[]>("/repos/"),
    create: (path: string, name?: string) =>
      request<Repo>("/repos/", { method: "POST", body: JSON.stringify({ path, name }) }),
    indexCode: (id: string) =>
      request<Repo>(`/repos/${id}/index/code`, { method: "POST" }),
    indexDocs: (id: string) =>
      request<Repo>(`/repos/${id}/index/docs`, { method: "POST" }),
    delete: (id: string) =>
      request<void>(`/repos/${id}`, { method: "DELETE" }),
  },

  runs: {
    create: (body: {
      repo_id: string;
      prompt: string;
      mode: RunMode;
      model?: string;
      paired_run_id?: string;
    }) => request<RunResult>("/runs/", { method: "POST", body: JSON.stringify(body) }),
    get: (id: string) => request<RunResult>(`/runs/${id}`),
    list: (repo_id?: string) =>
      request<RunResult[]>(`/runs/${repo_id ? `?repo_id=${repo_id}` : ""}`),
    compare: (runA: string, runB: string) =>
      request<ComparisonSummary>(`/runs/compare/${runA}/${runB}`),
  },
};
