import { useState } from "react";
import type { TraceStep } from "../api/client";

interface Props {
  trace: TraceStep[];
  mode: "baseline" | "jsuite";
}

const KIND_COLORS: Record<string, string> = {
  model_turn: "#64748b",
  tool_call: "#f59e0b",
  tool_result: "#475569",
  jmri_discover: "#8b5cf6",
  jmri_search: "#3b82f6",
  jmri_retrieve: "#22c55e",
  jmri_metadata: "#06b6d4",
};

const KIND_LABELS: Record<string, string> = {
  model_turn: "MODEL",
  tool_call: "TOOL",
  tool_result: "RESULT",
  jmri_discover: "jMRI DISCOVER",
  jmri_search: "jMRI SEARCH",
  jmri_retrieve: "jMRI RETRIEVE",
  jmri_metadata: "jMRI METADATA",
};

export function TraceViewer({ trace, mode }: Props) {
  const [expanded, setExpanded] = useState<number | null>(null);
  const [open, setOpen] = useState(false);

  return (
    <div style={{ marginTop: 12 }}>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          background: "none",
          border: "1px solid #334155",
          borderRadius: 6,
          color: "#94a3b8",
          padding: "4px 10px",
          fontSize: 11,
          cursor: "pointer",
          width: "100%",
          textAlign: "left",
        }}
      >
        {open ? "▼" : "▶"} Trace ({trace.length} steps)
        {mode === "jsuite" && (
          <span style={{ marginLeft: 8, color: "#6366f1", fontWeight: 700 }}>jMRI</span>
        )}
      </button>

      {open && (
        <div
          style={{
            marginTop: 4,
            maxHeight: 360,
            overflowY: "auto",
            background: "#0f172a",
            borderRadius: 6,
            padding: "8px 0",
            border: "1px solid #1e293b",
          }}
        >
          {trace.map((step) => {
            const color = KIND_COLORS[step.kind] ?? "#64748b";
            const kindLabel = KIND_LABELS[step.kind] ?? step.kind.toUpperCase();
            const isExpanded = expanded === step.step;

            return (
              <div
                key={step.step}
                style={{ borderBottom: "1px solid #1e293b" }}
              >
                <div
                  onClick={() => setExpanded(isExpanded ? null : step.step)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "5px 10px",
                    cursor: "pointer",
                    fontSize: 11,
                  }}
                >
                  <span style={{ color: "#475569", minWidth: 20, textAlign: "right" }}>
                    {step.step}
                  </span>
                  <span
                    style={{
                      color,
                      fontWeight: 700,
                      fontSize: 10,
                      minWidth: 110,
                      letterSpacing: 0.5,
                    }}
                  >
                    {kindLabel}
                  </span>
                  <span style={{ color: "#cbd5e1", flex: 1 }}>{step.label}</span>
                  {step.tokens && (
                    <span style={{ color: "#475569" }}>{step.tokens} tok</span>
                  )}
                  {step.timing_ms && (
                    <span style={{ color: "#475569" }}>{step.timing_ms}ms</span>
                  )}
                  {!!step.detail && (
                    <span style={{ color: "#334155" }}>{isExpanded ? "▲" : "▼"}</span>
                  )}
                </div>
                {isExpanded && !!step.detail && (
                  <pre
                    style={{
                      margin: 0,
                      padding: "8px 12px 8px 42px",
                      fontSize: 10,
                      color: "#94a3b8",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      background: "#0a0f1a",
                    }}
                  >
                    {typeof step.detail === "string"
                      ? step.detail
                      : JSON.stringify(step.detail, null, 2) as string}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
