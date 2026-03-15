import type { ComparisonSummary as CS } from "../api/client";

interface Props {
  summary: CS;
}

export function ComparisonSummary({ summary: s }: Props) {
  const { latency_ms, retrieval } = s;
  const tokensSaved = retrieval.jmri_tokens_saved ?? 0;
  const costAvoided = retrieval.jmri_cost_avoided ?? 0;
  const latencyDeltaS = (latency_ms.jsuite - latency_ms.baseline) / 1000;
  const latencyFaster = latencyDeltaS < 0;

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
          marginBottom: 14,
          fontSize: 11,
          textTransform: "uppercase",
          letterSpacing: 1,
        }}
      >
        jMRI Token Savings
      </div>

      {tokensSaved > 0 ? (
        <>
          {/* Hero metric */}
          <div
            style={{
              background: "#052e16",
              border: "1px solid #166534",
              borderRadius: 6,
              padding: "12px 14px",
              marginBottom: 12,
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ color: "#86efac", fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5 }}>
              Context tokens avoided by precision retrieval
            </div>
            <div style={{ color: "#22c55e", fontSize: 22, fontWeight: 800, letterSpacing: -0.5 }}>
              {tokensSaved.toLocaleString()}
              <span style={{ fontSize: 13, fontWeight: 400, color: "#86efac", marginLeft: 6 }}>tokens saved</span>
            </div>
            {costAvoided > 0 && (
              <div style={{ color: "#4ade80", fontSize: 13, fontWeight: 600 }}>
                ${costAvoided.toFixed(2)}{" "}
                <span style={{ color: "#86efac", fontWeight: 400, fontSize: 11 }}>cost avoided</span>
              </div>
            )}
          </div>

          <div style={{ fontSize: 11, color: "#475569", lineHeight: 1.5, marginBottom: 12 }}>
            jMRI retrieved only the symbols and sections Claude needed — not entire files.
            Full-file reads would have sent{" "}
            <span style={{ color: "#94a3b8" }}>{tokensSaved.toLocaleString()} additional tokens</span>{" "}
            of context to the model.
          </div>
        </>
      ) : (
        <div style={{ color: "#475569", fontSize: 12, marginBottom: 12, fontStyle: "italic" }}>
          No jMRI retrieval data — run a j Suite query that triggers symbol or section lookups.
        </div>
      )}

      {/* Latency */}
      <div style={{ borderTop: "1px solid #1e293b", paddingTop: 10, display: "grid", gridTemplateColumns: "1fr auto auto", gap: "4px 14px", alignItems: "center" }}>
        <span style={{ color: "#475569", fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5, gridColumn: "1 / -1", marginBottom: 2 }}>
          Latency
        </span>
        <span style={{ color: "#64748b" }}>Baseline</span>
        <span style={{ color: "#94a3b8", textAlign: "right" }}>{(latency_ms.baseline / 1000).toFixed(2)}s</span>
        <span />
        <span style={{ color: "#64748b" }}>j Suite</span>
        <span style={{ color: "#94a3b8", textAlign: "right" }}>{(latency_ms.jsuite / 1000).toFixed(2)}s</span>
        <span
          style={{
            color: latencyFaster ? "#22c55e" : "#f59e0b",
            fontWeight: 600,
            fontSize: 11,
            textAlign: "right",
          }}
        >
          {latencyFaster ? `${Math.abs(latencyDeltaS).toFixed(2)}s faster` : `${latencyDeltaS.toFixed(2)}s slower`}
        </span>
      </div>
    </div>
  );
}
