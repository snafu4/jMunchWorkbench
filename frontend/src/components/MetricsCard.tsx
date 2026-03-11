import type { Metrics, RunMode } from "../api/client";

interface Props {
  mode: RunMode;
  metrics: Metrics;
}

export function MetricsCard({ mode, metrics: m }: Props) {
  const isJSuite = mode === "jsuite";
  const accentColor = isJSuite ? "#6366f1" : "#64748b";
  const label = isJSuite ? "j Suite" : "Baseline";

  return (
    <div
      style={{
        background: "#1e293b",
        border: `1px solid ${accentColor}`,
        borderRadius: 8,
        padding: "12px 14px",
        fontSize: 12,
      }}
    >
      <div
        style={{
          fontWeight: 700,
          color: accentColor,
          marginBottom: 10,
          fontSize: 11,
          textTransform: "uppercase",
          letterSpacing: 1,
        }}
      >
        {label} Metrics
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 16px" }}>
        <Row label="Input tokens" value={m.input_tokens.toLocaleString()} />
        <Row label="Output tokens" value={m.output_tokens.toLocaleString()} />
        <Row label="Total tokens" value={m.total_tokens.toLocaleString()} highlight />
        <Row label="Latency" value={`${(m.latency_ms / 1000).toFixed(2)}s`} highlight />
        <Row label="Tool calls" value={m.tool_calls} />
        {!isJSuite && <Row label="Files opened" value={m.files_opened} />}
        {isJSuite && <Row label="Symbols retrieved" value={m.symbols_retrieved} />}
        {isJSuite && <Row label="Sections retrieved" value={m.sections_retrieved} />}
        {isJSuite && m.tokens_saved != null && (
          <Row label="jMRI tokens saved" value={m.tokens_saved.toLocaleString()} accent />
        )}
        {isJSuite && m.cost_avoided != null && (
          <Row label="Cost avoided" value={`$${m.cost_avoided.toFixed(5)}`} accent />
        )}
        {isJSuite && m.retrieval_timing_ms != null && (
          <Row label="Retrieval time" value={`${m.retrieval_timing_ms.toFixed(0)}ms`} />
        )}
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  highlight,
  accent,
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
  accent?: boolean;
}) {
  return (
    <>
      <span style={{ color: "#94a3b8" }}>{label}</span>
      <span
        style={{
          color: accent ? "#22c55e" : highlight ? "#e2e8f0" : "#cbd5e1",
          fontWeight: highlight || accent ? 700 : 400,
          textAlign: "right",
        }}
      >
        {value}
      </span>
    </>
  );
}
