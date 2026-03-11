import type { ComparisonSummary as CS } from "../api/client";

interface Props {
  summary: CS;
}

export function ComparisonSummary({ summary: s }: Props) {
  const { tokens, latency_ms, retrieval } = s;

  return (
    <div
      style={{
        background: "#0f172a",
        border: "1px solid #6366f1",
        borderRadius: 8,
        padding: "14px 16px",
        fontSize: 12,
      }}
    >
      <div
        style={{
          fontWeight: 700,
          color: "#6366f1",
          marginBottom: 12,
          fontSize: 11,
          textTransform: "uppercase",
          letterSpacing: 1,
        }}
      >
        Comparison Summary
      </div>

      <Section title="Tokens">
        <CompRow label="Baseline" value={tokens.baseline.toLocaleString()} />
        <CompRow label="j Suite" value={tokens.jsuite.toLocaleString()} accent />
        <CompRow
          label="Saved"
          value={`${tokens.saved.toLocaleString()} (${tokens.percent_reduction}% reduction)`}
          bold
          positive={tokens.saved > 0}
        />
      </Section>

      <Section title="Latency">
        <CompRow label="Baseline" value={`${(latency_ms.baseline / 1000).toFixed(2)}s`} />
        <CompRow label="j Suite" value={`${(latency_ms.jsuite / 1000).toFixed(2)}s`} accent />
        <CompRow
          label="Speedup"
          value={`${(latency_ms.saved / 1000).toFixed(2)}s (${latency_ms.percent_speedup}%)`}
          bold
          positive={latency_ms.saved > 0}
        />
      </Section>

      <Section title="Retrieval">
        <CompRow label="Baseline files opened" value={retrieval.baseline_files_opened} />
        <CompRow label="j Suite symbols retrieved" value={retrieval.jsuite_symbols_retrieved} accent />
        <CompRow label="j Suite sections retrieved" value={retrieval.jsuite_sections_retrieved} accent />
        {retrieval.jmri_tokens_saved != null && (
          <CompRow
            label="jMRI tokens saved (_meta)"
            value={retrieval.jmri_tokens_saved.toLocaleString()}
            bold
            positive
          />
        )}
        {retrieval.jmri_cost_avoided != null && (
          <CompRow
            label="Cost avoided"
            value={`$${retrieval.jmri_cost_avoided.toFixed(5)}`}
            bold
            positive
          />
        )}
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ color: "#475569", fontSize: 10, textTransform: "uppercase", marginBottom: 4 }}>
        {title}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "3px 16px" }}>
        {children}
      </div>
    </div>
  );
}

function CompRow({
  label,
  value,
  bold,
  accent,
  positive,
}: {
  label: string;
  value: string | number;
  bold?: boolean;
  accent?: boolean;
  positive?: boolean;
}) {
  const color = positive ? "#22c55e" : accent ? "#6366f1" : "#94a3b8";
  return (
    <>
      <span style={{ color: "#64748b" }}>{label}</span>
      <span style={{ color, fontWeight: bold ? 700 : 400, textAlign: "right" }}>{value}</span>
    </>
  );
}
