import { useState } from "react";
import { api } from "../api/client";
import type { Repo } from "../api/client";

interface Props {
  repos: Repo[];
  selected: Repo | null;
  onSelect: (repo: Repo) => void;
  onReposChange: (repos: Repo[]) => void;
}

export function RepoSelector({ repos, selected, onSelect, onReposChange }: Props) {
  const [path, setPath] = useState("");
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [indexingCode, setIndexingCode] = useState(false);
  const [indexingDocs, setIndexingDocs] = useState(false);
  const [error, setError] = useState("");

  async function handleAdd() {
    if (!path.trim()) return;
    setAdding(true);
    setError("");
    try {
      const repo = await api.repos.create(path.trim(), name.trim() || undefined);
      const updated = await api.repos.list();
      onReposChange(updated);
      onSelect(repo);
      setPath("");
      setName("");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setAdding(false);
    }
  }

  async function handleIndexCode() {
    if (!selected) return;
    setIndexingCode(true);
    try {
      const updated = await api.repos.indexCode(selected.id);
      onReposChange(repos.map((r) => (r.id === updated.id ? updated : r)));
      onSelect(updated);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setIndexingCode(false);
    }
  }

  async function handleIndexDocs() {
    if (!selected) return;
    setIndexingDocs(true);
    try {
      const updated = await api.repos.indexDocs(selected.id);
      onReposChange(repos.map((r) => (r.id === updated.id ? updated : r)));
      onSelect(updated);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setIndexingDocs(false);
    }
  }

  const statusBadge = (s: string) => {
    const color =
      s === "ready" ? "#22c55e" : s === "indexing" ? "#f59e0b" : s === "error" ? "#ef4444" : "#6b7280";
    return (
      <span style={{ color, fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>
        {s}
      </span>
    );
  };

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13, color: "#94a3b8" }}>
        REPOSITORY
      </div>

      {repos.length > 0 && (
        <select
          value={selected?.id ?? ""}
          onChange={(e) => {
            const repo = repos.find((r) => r.id === e.target.value);
            if (repo) onSelect(repo);
          }}
          style={selectStyle}
        >
          <option value="">— select a repo —</option>
          {repos.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      )}

      {selected && (
        <div style={{ background: "#1e293b", borderRadius: 6, padding: "8px 10px", marginTop: 8, fontSize: 12 }}>
          <div style={{ color: "#94a3b8", marginBottom: 4, wordBreak: "break-all" }}>
            {selected.path}
          </div>
          <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
            <span>Code: {statusBadge(selected.code_status)}</span>
            <span>Docs: {statusBadge(selected.docs_status)}</span>
            <button
              onClick={handleIndexCode}
              disabled={indexingCode}
              style={smallBtn}
            >
              {indexingCode ? "Indexing..." : "Index Code"}
            </button>
            <button
              onClick={handleIndexDocs}
              disabled={indexingDocs}
              style={smallBtn}
            >
              {indexingDocs ? "Indexing..." : "Index Docs"}
            </button>
          </div>
        </div>
      )}

      <div style={{ marginTop: 10 }}>
        <div style={{ display: "flex", gap: 6 }}>
          <input
            placeholder="Repo path (absolute)"
            value={path}
            onChange={(e) => setPath(e.target.value)}
            style={{ ...inputStyle, flex: 2 }}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <input
            placeholder="Name (optional)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ ...inputStyle, flex: 1 }}
          />
          <button onClick={handleAdd} disabled={adding || !path.trim()} style={addBtn}>
            {adding ? "..." : "Add"}
          </button>
        </div>
        {error && <div style={{ color: "#ef4444", fontSize: 12, marginTop: 4 }}>{error}</div>}
      </div>
    </div>
  );
}

const selectStyle: React.CSSProperties = {
  width: "100%",
  background: "#1e293b",
  border: "1px solid #334155",
  borderRadius: 6,
  color: "#e2e8f0",
  padding: "6px 8px",
  fontSize: 13,
};

const inputStyle: React.CSSProperties = {
  background: "#1e293b",
  border: "1px solid #334155",
  borderRadius: 6,
  color: "#e2e8f0",
  padding: "6px 8px",
  fontSize: 12,
  outline: "none",
};

const smallBtn: React.CSSProperties = {
  background: "#334155",
  border: "none",
  borderRadius: 4,
  color: "#94a3b8",
  padding: "3px 8px",
  fontSize: 11,
  cursor: "pointer",
};

const addBtn: React.CSSProperties = {
  background: "#3b82f6",
  border: "none",
  borderRadius: 6,
  color: "#fff",
  padding: "6px 14px",
  fontSize: 12,
  cursor: "pointer",
};
