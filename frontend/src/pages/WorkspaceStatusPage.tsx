import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, Database, RefreshCw, Server, ShieldCheck, XCircle } from "lucide-react";
import { apiRequest } from "../services/api";
import type { HealthResponse, SystemInfoResponse } from "../types/system";

const PHASES = [
  { phase: "Phase 1", name: "Architecture, Folder Structure & App Shell", status: "Completed" },
  { phase: "Phase 2", name: "MongoDB Connection & JWT Authentication", status: "Completed" },
  { phase: "Phase 3", name: "Research Project CRUD", status: "Completed" },
  { phase: "Phase 4", name: "AI Synthetic Persona Generator", status: "Completed" },
  { phase: "Phase 5", name: "Individual Persona Interview System", status: "Completed" },
  { phase: "Phase 6", name: "Multi-Agent Research Simulation", status: "Completed" },
  { phase: "Phase 7", name: "Product Concept Testing", status: "Completed" },
  { phase: "Phase 8", name: "AI & NLP Research Analysis", status: "Completed" },
  { phase: "Phase 9", name: "Real-Data Analytics Dashboard", status: "Completed" },
  { phase: "Phase 10", name: "PDF Report Generation & Research History", status: "Completed" },
  { phase: "Phase 11", name: "Testing, Hardening & Deployment Prep", status: "Completed" },
];

export function WorkspaceStatusPage() {
  const [searchParams] = useSearchParams();
  const activeModule = searchParams.get("module");

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [info, setInfo] = useState<SystemInfoResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const [h, s] = await Promise.all([
        apiRequest<HealthResponse>("/health"),
        apiRequest<SystemInfoResponse>("/system/info"),
      ]);
      setHealth(h);
      setInfo(s);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to connect to backend API");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            System Diagnostics & Implementation Roadmap
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Live verification of FastAPI backend connectivity, MongoDB persistence, and AI runtime
            configuration.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadStatus()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-violet-500/50 hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Status
        </button>
      </div>

      {activeModule ? (
        <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-3 text-sm text-violet-200">
          Module <span className="font-mono font-semibold">{activeModule}</span> is scheduled in the
          upcoming build phases below.
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          <XCircle className="h-5 w-5 shrink-0 text-rose-400" />
          <div>
            <p className="font-semibold">Backend Connection Failed</p>
            <p className="text-xs text-rose-200/80">{error}</p>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-slate-800 bg-[#0d1528] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Server className="h-4 w-4 text-violet-400" />
            Backend API & MongoDB Health
          </div>
          {health ? (
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-400">API Status</dt>
                <dd className="inline-flex items-center gap-1 font-medium text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {health.status.toUpperCase()}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">MongoDB</dt>
                <dd
                  className={`inline-flex items-center gap-1 font-medium ${
                    health.database_connected ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  <Database className="h-3.5 w-3.5" />
                  {health.database_connected ? "Connected" : "Disconnected"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Version</dt>
                <dd className="font-mono text-slate-200">{health.version}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">AI Mode</dt>
                <dd className="font-mono text-violet-300">{health.ai_mode}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-4 text-sm text-slate-400">
              {loading ? "Loading backend status..." : "Unavailable"}
            </p>
          )}
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#0d1528] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-violet-400" />
            AI Simulation Configuration
          </div>
          {info ? (
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Provider</span>
                <span className="font-mono text-slate-200">{info.llm_provider}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Active Model</span>
                <span className="font-mono text-slate-200">{info.llm_model}</span>
              </div>
              <p className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-xs leading-relaxed text-slate-300">
                {info.ai_disclaimer}
              </p>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-400">
              {loading ? "Loading system info..." : "Unavailable"}
            </p>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-slate-800 bg-[#0d1528] p-5">
        <h2 className="text-base font-semibold text-white">11-Phase Engineering Roadmap</h2>
        <div className="mt-4 divide-y divide-slate-800/80">
          {PHASES.map((item) => (
            <div key={item.phase} className="flex items-center justify-between py-2.5 text-sm">
              <div className="flex items-center gap-3">
                <span className="w-20 font-mono text-xs text-violet-300">{item.phase}</span>
                <span className="text-slate-200">{item.name}</span>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  item.status === "Completed"
                    ? "bg-emerald-500/15 text-emerald-300"
                    : item.status === "Next"
                      ? "bg-violet-500/15 text-violet-300"
                      : "bg-slate-800 text-slate-400"
                }`}
              >
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
