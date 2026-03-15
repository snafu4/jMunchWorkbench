import type { RunResult, ComparisonSummary, RunStatus, RunMode } from "../api/client";
import { TraceViewer } from "./TraceViewer";

interface Props {
  runs: RunResult[];
  polling: Set<string>;
  comparison: ComparisonSummary | null;
  lastBaselineId: string | null;
  lastJSuiteId: string | null;
}

const STATUS_COLOR: Record<RunStatus, string> = {
  pending: "#f59e0b",
  running: "#3b82f6",
  complete: "#22c55e",
  error: "#ef4444",
};

const COST_PER_MILLION = 5; // $5 per million input tokens

function groupRuns(runs: RunResult[]) {
  const groups = new Map<string, { baseline?: RunResult; jsuite?: RunResult }>();
  for (const run of runs) {
    if (!groups.has(run.prompt)) groups.set(run.prompt, {});
    const g = groups.get(run.prompt)!;
    if (run.mode === "baseline") g.baseline = run;
    else if (run.mode === "jsuite") g.jsuite = run;
  }
  return Array.from(groups.entries())
    .reverse()
    .map(([prompt, g]) => ({ prompt, ...g }));
}

export function ChatPane({ runs, polling, comparison, lastBaselineId, lastJSuiteId }: Props) {
  if (runs.length === 0) {
    return (
      <div style={{ color: "#475569", fontSize: 13, padding: "40px 0", textAlign: "center" }}>
        Select a repo and enter a prompt to start comparing.
      </div>
    );
  }

  const groups = groupRuns(runs);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, padding: "4px 0" }}>
      {groups.map(({ prompt, baseline, jsuite }) => {
        const isPaired = !!(baseline && jsuite);
        const groupComparison =
          isPaired && comparison &&
          (baseline.id === lastBaselineId || jsuite.id === lastJSuiteId)
            ? comparison : null;

        if (isPaired) {
          return (
            <PairedGroup
              key={prompt}
              prompt={prompt}
              baseline={baseline}
              jsuite={jsuite}
              polling={polling}
              comparison={groupComparison}
            />
          );
        }

        const run = (baseline ?? jsuite)!;
        return <SingleCard key={run.id} run={run} isPolling={polling.has(run.id)} />;
      })}
    </div>
  );
}

// ── Paired layout ──────────────────────────────────────────────────────────

function PairedGroup({
  prompt, baseline, jsuite, polling, comparison,
}: {
  prompt: string;
  baseline: RunResult;
  jsuite: RunResult;
  polling: Set<string>;
  comparison: ComparisonSummary | null;
}) {
  const tokensSaved = comparison?.retrieval.jmri_tokens_saved ?? 0;
  const bothComplete = baseline.status === "complete" && jsuite.status === "complete";

  return (
    <div style={{ background: "#1e293b", borderRadius: 10, border: "1px solid #334155", overflow: "hidden" }}>

      {/* Shared prompt */}
      <div style={{ padding: "8px 14px", background: "#0f172a", borderBottom: "1px solid #1e293b" }}>
        <div style={{ fontSize: 10, color: "#475569", textTransform: "uppercase", letterSpacing: 0.5 }}>Prompt</div>
        <div style={{ color: "#e2e8f0", fontSize: 13, marginTop: 3 }}>{prompt}</div>
      </div>

      {/* Mode headers */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}>
        <ModeHeader run={baseline} isPolling={polling.has(baseline.id)} />
        <ModeHeader run={jsuite} isPolling={polling.has(jsuite.id)} borderLeft />
      </div>

      {/* Errors */}
      {(baseline.error || jsuite.error) && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", borderTop: "1px solid #1e293b" }}>
          <ErrorBlock error={baseline.error} />
          <ErrorBlock error={jsuite.error} borderLeft />
        </div>
      )}

      {/* Answers side-by-side */}
      {(baseline.answer || jsuite.answer) && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", borderTop: "1px solid #1e293b" }}>
          <AnswerBlock text={baseline.answer} />
          <AnswerBlock text={jsuite.answer} borderLeft />
        </div>
      )}

      {/* Savings breakdown — the main comparison */}
      {bothComplete && (
        <div style={{ borderTop: "1px solid #1e293b", padding: "14px 16px" }}>
          <SavingsBreakdown baseline={baseline} jsuite={jsuite} tokensSaved={tokensSaved} />
        </div>
      )}

      {/* Trace drilldown */}
      {(baseline.trace?.length > 0 || jsuite.trace?.length > 0) && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", borderTop: "1px solid #1e293b" }}>
          <div style={{ padding: "8px 14px" }}>
            {baseline.trace?.length > 0 && <TraceViewer trace={baseline.trace} mode="baseline" />}
          </div>
          <div style={{ padding: "8px 14px", borderLeft: "1px solid #1e293b" }}>
            {jsuite.trace?.length > 0 && <TraceViewer trace={jsuite.trace} mode="jsuite" />}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Savings Breakdown ──────────────────────────────────────────────────────

function SavingsBreakdown({
  baseline, jsuite, tokensSaved,
}: {
  baseline: RunResult;
  jsuite: RunResult;
  tokensSaved: number;
}) {
  const bm = baseline.metrics;
  const jm = jsuite.metrics;
  if (!bm || !jm) return null;

  const costAvoided = (tokensSaved / 1_000_000) * COST_PER_MILLION;
  const schemaOverhead = jm.input_tokens - bm.input_tokens;
  const netSaved = tokensSaved - Math.max(0, schemaOverhead);
  const retrievedTokens = jm.retrieved_content_tokens ?? 0;
  const fullFileTokens = tokensSaved + retrievedTokens;
  const reductionRatio = retrievedTokens > 0 ? Math.round(fullFileTokens / retrievedTokens) : null;
  const latencyDeltaS = (jm.latency_ms - bm.latency_ms) / 1000;
  const latencyFaster = latencyDeltaS < 0;

  return (
    <div>
      {/* Hero */}
      <div
        style={{
          background: tokensSaved > 0 ? "#052e16" : "#1e293b",
          border: `1px solid ${tokensSaved > 0 ? "#166534" : "#334155"}`,
          borderRadius: 8,
          padding: "12px 14px",
          marginBottom: 12,
        }}
      >
        <div style={{ fontSize: 10, color: "#86efac", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 }}>
          jMRI Token Savings
        </div>
        {tokensSaved > 0 ? (
          <div style={{ display: "flex", alignItems: "baseline", gap: 16, flexWrap: "wrap" }}>
            <span style={{ color: "#22c55e", fontSize: 22, fontWeight: 800, letterSpacing: -0.5 }}>
              {tokensSaved.toLocaleString()}
              <span style={{ fontSize: 13, fontWeight: 400, color: "#86efac", marginLeft: 6 }}>tokens saved</span>
            </span>
            <span style={{ color: "#4ade80", fontSize: 14, fontWeight: 600 }}>
              ${costAvoided.toFixed(2)}
              <span style={{ color: "#86efac", fontSize: 11, fontWeight: 400, marginLeft: 4 }}>at $5/M input</span>
            </span>
            {reductionRatio !== null && (
              <span style={{ color: "#a78bfa", fontSize: 14, fontWeight: 700 }}>
                {reductionRatio.toLocaleString()}×
                <span style={{ color: "#c4b5fd", fontSize: 11, fontWeight: 400, marginLeft: 4 }}>reduction</span>
              </span>
            )}
          </div>
        ) : (
          <div style={{ color: "#64748b", fontSize: 12, fontStyle: "italic" }}>
            No jMRI retrieval data for this run — symbols or sections were not retrieved.
          </div>
        )}
      </div>

      {/* How we got there */}
      <div style={{ fontSize: 10, color: "#475569", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
        How we got there
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>

        {/* Without jMRI column */}
        <div style={{ background: "#0f172a", borderRadius: 7, padding: "10px 12px", border: "1px solid #334155" }}>
          <div style={{ fontSize: 10, color: "#64748b", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
            Without jMRI
          </div>
          <MetaRow label="Tool calls" value={bm.tool_calls} />
          <MetaRow label="Input tokens" value={bm.input_tokens.toLocaleString()} />
          <MetaRow label="Output tokens" value={bm.output_tokens.toLocaleString()} />
          <MetaRow label="Latency" value={`${(bm.latency_ms / 1000).toFixed(2)}s`} />
          {tokensSaved > 0 && (
            <div
              style={{
                marginTop: 10,
                padding: "7px 9px",
                background: "#1a0a0a",
                borderRadius: 5,
                border: "1px solid #7f1d1d44",
                fontSize: 11,
                color: "#fca5a5",
                lineHeight: 1.5,
              }}
            >
              Reading full files for this answer would push{" "}
              <strong style={{ color: "#f87171" }}>{tokensSaved.toLocaleString()} tokens</strong>{" "}
              of code into Claude's context.
            </div>
          )}
        </div>

        {/* With jMRI column */}
        <div style={{ background: "#0f172a", borderRadius: 7, padding: "10px 12px", border: "1px solid #166534" }}>
          <div style={{ fontSize: 10, color: "#22c55e", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
            With jMRI
          </div>
          <MetaRow label="Tool calls" value={jm.tool_calls} />
          <MetaRow
            label="Input tokens"
            value={jm.input_tokens.toLocaleString()}
            note={schemaOverhead > 0 ? `+${schemaOverhead.toLocaleString()} tool schemas` : undefined}
          />
          <MetaRow label="Output tokens" value={jm.output_tokens.toLocaleString()} />
          <MetaRow label="Latency" value={`${(jm.latency_ms / 1000).toFixed(2)}s`} />
          {tokensSaved > 0 && (
            <div
              style={{
                marginTop: 10,
                padding: "7px 9px",
                background: "#052e16",
                borderRadius: 5,
                border: "1px solid #16653444",
                fontSize: 11,
                color: "#86efac",
                lineHeight: 1.6,
              }}
            >
              Precision retrieval sent only the symbols and sections Claude asked for —{" "}
              <strong style={{ color: "#22c55e" }}>{tokensSaved.toLocaleString()} tokens of code never entered context.</strong>
              {retrievedTokens > 0 && (
                <div style={{ marginTop: 5, color: "#6ee7b7", borderTop: "1px solid #16653466", paddingTop: 5 }}>
                  Retrieved: ~{retrievedTokens.toLocaleString()} tokens
                  {"  ·  "}Full files: ~{fullFileTokens.toLocaleString()} tokens
                  {reductionRatio !== null && (
                    <span style={{ color: "#a78bfa", fontWeight: 700 }}>{"  ·  "}{reductionRatio.toLocaleString()}× smaller</span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Explanatory footer */}
      {tokensSaved > 0 && schemaOverhead > 0 && (
        <div
          style={{
            fontSize: 11,
            color: "#475569",
            lineHeight: 1.6,
            borderTop: "1px solid #1e293b",
            paddingTop: 10,
          }}
        >
          <span style={{ color: "#64748b" }}>
            The {schemaOverhead.toLocaleString()} extra input tokens in j Suite are fixed tool-schema
            overhead — the JSON schemas for all MCP tools are sent to Claude on every turn.
            {netSaved > 0 && (
              <> Net context savings vs full-file reads:{" "}
                <span style={{ color: "#4ade80", fontWeight: 600 }}>{netSaved.toLocaleString()} tokens</span>.
              </>
            )}
          </span>
          {"  "}
          <span style={{ color: "#334155" }}>
            Latency: baseline {(bm.latency_ms / 1000).toFixed(2)}s · j Suite {(jm.latency_ms / 1000).toFixed(2)}s
            {" "}
            <span style={{ color: latencyFaster ? "#22c55e" : "#f59e0b" }}>
              ({latencyFaster ? `${Math.abs(latencyDeltaS).toFixed(2)}s faster` : `${latencyDeltaS.toFixed(2)}s slower`})
            </span>
          </span>
        </div>
      )}
    </div>
  );
}

function MetaRow({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 4, fontSize: 12 }}>
      <span style={{ color: "#64748b" }}>{label}</span>
      <span style={{ color: "#94a3b8", textAlign: "right" }}>
        {value}
        {note && <span style={{ color: "#475569", fontSize: 10, marginLeft: 5 }}>({note})</span>}
      </span>
    </div>
  );
}

// ── Shared sub-components ──────────────────────────────────────────────────

function ModeHeader({ run, isPolling, borderLeft }: { run: RunResult; isPolling: boolean; borderLeft?: boolean }) {
  const isJSuite = run.mode === "jsuite";
  const modeColor = isJSuite ? "#6366f1" : "#64748b";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 12px", background: "#0f172a", borderLeft: borderLeft ? "1px solid #1e293b" : undefined }}>
      <span style={{ background: modeColor, color: "#fff", borderRadius: 4, padding: "1px 8px", fontSize: 10, fontWeight: 700, letterSpacing: 0.5 }}>
        {isJSuite ? "j Suite" : "Baseline"}
      </span>
      <span style={{ color: "#475569", fontSize: 11 }}>{run.model}</span>
      <span style={{ marginLeft: "auto", color: STATUS_COLOR[run.status], fontSize: 11, fontWeight: 600 }}>
        {isPolling ? "running..." : run.status}
      </span>
    </div>
  );
}

function ErrorBlock({ error, borderLeft }: { error?: string; borderLeft?: boolean }) {
  if (!error) return <div style={{ borderLeft: borderLeft ? "1px solid #1e293b" : undefined }} />;
  return (
    <div style={{ padding: "8px 12px", background: "#1a0a0a", borderLeft: borderLeft ? "1px solid #7f1d1d" : undefined }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: "#ef4444", marginBottom: 3, letterSpacing: 0.5 }}>ERROR</div>
      <div style={{ color: "#fca5a5", fontSize: 12, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{error}</div>
    </div>
  );
}

function AnswerBlock({ text, borderLeft }: { text?: string; borderLeft?: boolean }) {
  return (
    <div style={{ padding: "10px 12px", borderLeft: borderLeft ? "1px solid #1e293b" : undefined, minHeight: 32 }}>
      {text ? (
        <>
          <div style={{ fontSize: 10, color: "#475569", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 5 }}>Answer</div>
          <div style={{ color: "#cbd5e1", fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{text}</div>
        </>
      ) : (
        <div style={{ color: "#334155", fontSize: 12, fontStyle: "italic" }}>—</div>
      )}
    </div>
  );
}

// ── Single (unpaired) card ─────────────────────────────────────────────────

function SingleCard({ run, isPolling }: { run: RunResult; isPolling: boolean }) {
  const isJSuite = run.mode === "jsuite";
  const modeColor = isJSuite ? "#6366f1" : "#64748b";
  const m = run.metrics;

  return (
    <div style={{ background: "#1e293b", borderRadius: 10, border: `1px solid ${modeColor}44`, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", background: "#0f172a", borderBottom: `1px solid ${modeColor}44` }}>
        <span style={{ background: modeColor, color: "#fff", borderRadius: 4, padding: "1px 8px", fontSize: 10, fontWeight: 700, letterSpacing: 0.5 }}>
          {isJSuite ? "j Suite" : "Baseline"}
        </span>
        <span style={{ color: "#475569", fontSize: 11 }}>{run.model}</span>
        <span style={{ marginLeft: "auto", color: STATUS_COLOR[run.status], fontSize: 11, fontWeight: 600 }}>
          {isPolling ? "running..." : run.status}
        </span>
      </div>

      {run.error && (
        <div style={{ padding: "10px 12px", background: "#1a0a0a", borderBottom: "1px solid #7f1d1d" }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "#ef4444", marginBottom: 4, letterSpacing: 0.5 }}>ERROR</div>
          <div style={{ color: "#fca5a5", fontSize: 12, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{run.error}</div>
        </div>
      )}

      <div style={{ padding: "10px 12px", borderBottom: "1px solid #0f172a" }}>
        <div style={{ fontSize: 11, color: "#475569", marginBottom: 4 }}>Prompt</div>
        <div style={{ color: "#e2e8f0", fontSize: 13 }}>{run.prompt}</div>
      </div>

      {run.answer && (
        <div style={{ padding: "10px 12px", borderBottom: "1px solid #0f172a" }}>
          <div style={{ fontSize: 11, color: "#475569", marginBottom: 4 }}>Answer</div>
          <div style={{ color: "#cbd5e1", fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{run.answer}</div>
        </div>
      )}

      {m && (
        <div style={{ padding: "10px 12px" }}>
          {[
            ["Input tokens", m.input_tokens.toLocaleString()],
            ["Output tokens", m.output_tokens.toLocaleString()],
            ["Total tokens", m.total_tokens.toLocaleString()],
            ["Latency", `${(m.latency_ms / 1000).toFixed(2)}s`],
            ["Tool calls", m.tool_calls],
            ...(m.tokens_saved ? [["jMRI tokens saved", m.tokens_saved.toLocaleString()]] : []),
          ].map(([label, value]) => (
            <MetaRow key={label as string} label={label as string} value={value as string} />
          ))}
          {run.trace.length > 0 && <div style={{ marginTop: 10 }}><TraceViewer trace={run.trace} mode={run.mode} /></div>}
        </div>
      )}
    </div>
  );
}
