import type { RunResult } from "../api/client";
import { MetricsCard } from "./MetricsCard";
import { TraceViewer } from "./TraceViewer";

interface Props {
  runs: RunResult[];
  polling: Set<string>;
}

const MODE_COLOR: Record<string, string> = {
  baseline: "#64748b",
  jsuite: "#6366f1",
};

const MODE_LABEL: Record<string, string> = {
  baseline: "Baseline",
  jsuite: "j Suite",
};

const STATUS_COLOR: Record<string, string> = {
  pending: "#f59e0b",
  running: "#3b82f6",
  complete: "#22c55e",
  error: "#ef4444",
};

export function ChatPane({ runs, polling }: Props) {
  if (runs.length === 0) {
    return (
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#475569",
          fontSize: 13,
        }}
      >
        Select a repo and enter a prompt to start comparing.
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 16, padding: "4px 0" }}>
      {[...runs].reverse().map((run) => (
        <RunCard key={run.id} run={run} isPolling={polling.has(run.id)} />
      ))}
    </div>
  );
}

function RunCard({ run, isPolling }: { run: RunResult; isPolling: boolean }) {
  const modeColor = MODE_COLOR[run.mode];
  const modeLabel = MODE_LABEL[run.mode];

  return (
    <div
      style={{
        background: "#1e293b",
        borderRadius: 10,
        border: `1px solid ${modeColor}44`,
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "8px 12px",
          background: "#0f172a",
          borderBottom: `1px solid ${modeColor}44`,
        }}
      >
        <span
          style={{
            background: modeColor,
            color: "#fff",
            borderRadius: 4,
            padding: "1px 8px",
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: 0.5,
          }}
        >
          {modeLabel}
        </span>
        <span style={{ color: "#475569", fontSize: 11 }}>{run.model}</span>
        <span
          style={{
            marginLeft: "auto",
            color: STATUS_COLOR[run.status],
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          {isPolling ? "running..." : run.status}
        </span>
      </div>

      {/* Prompt */}
      <div style={{ padding: "10px 12px", borderBottom: "1px solid #0f172a" }}>
        <div style={{ fontSize: 11, color: "#475569", marginBottom: 4 }}>Prompt</div>
        <div style={{ color: "#e2e8f0", fontSize: 13 }}>{run.prompt}</div>
      </div>

      {/* Answer */}
      {run.answer && (
        <div style={{ padding: "10px 12px", borderBottom: "1px solid #0f172a" }}>
          <div style={{ fontSize: 11, color: "#475569", marginBottom: 4 }}>Answer</div>
          <div
            style={{
              color: "#cbd5e1",
              fontSize: 13,
              lineHeight: 1.6,
              whiteSpace: "pre-wrap",
              maxHeight: 300,
              overflowY: "auto",
            }}
          >
            {run.answer}
          </div>
        </div>
      )}

      {run.error && (
        <div style={{ padding: "10px 12px", color: "#ef4444", fontSize: 12 }}>
          Error: {run.error}
        </div>
      )}

      {/* Metrics */}
      {run.metrics && (
        <div style={{ padding: "10px 12px" }}>
          <MetricsCard mode={run.mode} metrics={run.metrics} />
          {run.trace.length > 0 && (
            <TraceViewer trace={run.trace} mode={run.mode} />
          )}
        </div>
      )}
    </div>
  );
}
