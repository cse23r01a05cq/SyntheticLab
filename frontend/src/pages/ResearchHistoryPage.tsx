import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  BrainCircuit,
  FileBarChart,
  FlaskConical,
  GitCompare,
  History,
  MessageSquare,
  Trash2,
} from "lucide-react";
import { analysisService } from "../services/analysisService";
import { conceptTestService } from "../services/conceptTestService";
import { interviewService } from "../services/interviewService";
import { projectService } from "../services/projectService";
import { reportService } from "../services/reportService";
import { simulationService } from "../services/simulationService";
import type { ResearchAnalysis } from "../types/analysis";
import type { ConceptTest } from "../types/conceptTest";
import type { InterviewSummary } from "../types/interview";
import type { ResearchProject } from "../types/project";
import type { ResearchReport } from "../types/report";
import type { SimulationSession } from "../types/simulation";

type HistoryTab = "interviews" | "simulations" | "concepts" | "analyses" | "reports";

export function ResearchHistoryPage() {
  const [tab, setTab] = useState<HistoryTab>("interviews");
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [projectFilter, setProjectFilter] = useState("");

  const [interviews, setInterviews] = useState<InterviewSummary[]>([]);
  const [simulations, setSimulations] = useState<SimulationSession[]>([]);
  const [concepts, setConcepts] = useState<ConceptTest[]>([]);
  const [analyses, setAnalyses] = useState<ResearchAnalysis[]>([]);
  const [reports, setReports] = useState<ResearchReport[]>([]);

  const [compareConceptIds, setCompareConceptIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    const pid = projectFilter || undefined;
    try {
      const [projRes, ivRes, simRes, ctRes, anRes, repRes] = await Promise.all([
        projectService.list({ page: 1, page_size: 50 }),
        interviewService.listAll(pid),
        simulationService.listAll(pid),
        conceptTestService.listAll(pid),
        analysisService.listAll(pid),
        reportService.listAll(pid),
      ]);
      setProjects(projRes.items);
      setInterviews(ivRes.items);
      setSimulations(simRes.items);
      setConcepts(ctRes.items);
      setAnalyses(anRes.items);
      setReports(repRes.items);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load research history");
    } finally {
      setLoading(false);
    }
  }, [projectFilter]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const projectMap = useMemo(
    () => Object.fromEntries(projects.map((p) => [p.id, p.project_name])),
    [projects]
  );

  const comparedConcepts = useMemo(
    () => concepts.filter((c) => compareConceptIds.includes(c.id)),
    [concepts, compareConceptIds]
  );

  const toggleConceptCompare = (id: string) => {
    setCompareConceptIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev.slice(-2), id]
    );
  };

  const handleDelete = async (kind: HistoryTab, id: string) => {
    if (!window.confirm("Delete this saved research record?")) return;
    try {
      if (kind === "interviews") {
        await interviewService.remove(id);
        setInterviews((prev) => prev.filter((i) => i.id !== id));
      } else if (kind === "simulations") {
        await simulationService.remove(id);
        setSimulations((prev) => prev.filter((s) => s.id !== id));
      } else if (kind === "concepts") {
        await conceptTestService.remove(id);
        setConcepts((prev) => prev.filter((c) => c.id !== id));
        setCompareConceptIds((prev) => prev.filter((cid) => cid !== id));
      } else if (kind === "analyses") {
        await analysisService.remove(id);
        setAnalyses((prev) => prev.filter((a) => a.id !== id));
      } else {
        await reportService.remove(id);
        setReports((prev) => prev.filter((r) => r.id !== id));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete session");
    }
  };

  const tabs: { id: HistoryTab; label: string; count: number; icon: typeof History }[] = [
    { id: "interviews", label: "Interviews", count: interviews.length, icon: MessageSquare },
    { id: "simulations", label: "Multi-Agent Panels", count: simulations.length, icon: Bot },
    { id: "concepts", label: "Concept Tests", count: concepts.length, icon: FlaskConical },
    { id: "analyses", label: "AI Analyses", count: analyses.length, icon: BrainCircuit },
    { id: "reports", label: "Reports", count: reports.length, icon: FileBarChart },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Research History</h1>
          <p className="mt-1 text-sm text-slate-400">
            Reopen interviews, review saved analyses, compare previous product concepts, or remove
            unwanted sessions.
          </p>
        </div>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          aria-label="Filter history by project"
          className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
        >
          <option value="">All Research Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.project_name}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                active
                  ? "border-violet-500/50 bg-violet-500/15 text-violet-200"
                  : "border-slate-800 bg-[#0d1528] text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px]">
                {item.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Concept Side-by-Side Comparison */}
      {tab === "concepts" && comparedConcepts.length >= 2 ? (
        <section className="overflow-x-auto rounded-2xl border border-violet-500/35 bg-[#0d1528] p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <GitCompare className="h-4 w-4 text-violet-400" />
            Product Concept Comparison ({comparedConcepts.length} selected)
          </div>
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4">Metric (Simulated 1–10)</th>
                {comparedConcepts.map((c) => (
                  <th key={c.id} className="py-2 pr-4 font-semibold text-white">
                    {c.concept_title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-300">
              <tr>
                <td className="py-2 pr-4 text-slate-400">Target Feature</td>
                {comparedConcepts.map((c) => (
                  <td key={c.id} className="py-2 pr-4">
                    {c.target_feature}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-4 text-slate-400">Avg Overall Appeal</td>
                {comparedConcepts.map((c) => (
                  <td key={c.id} className="py-2 pr-4 font-mono text-violet-300">
                    {c.summary_metrics.avg_overall_appeal}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-4 text-slate-400">Avg Usefulness</td>
                {comparedConcepts.map((c) => (
                  <td key={c.id} className="py-2 pr-4 font-mono">
                    {c.summary_metrics.avg_perceived_usefulness}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-4 text-slate-400">Avg Ease of Use</td>
                {comparedConcepts.map((c) => (
                  <td key={c.id} className="py-2 pr-4 font-mono">
                    {c.summary_metrics.avg_ease_of_use}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-4 text-slate-400">Avg Simulated Try Score</td>
                {comparedConcepts.map((c) => (
                  <td key={c.id} className="py-2 pr-4 font-mono text-emerald-300">
                    {c.summary_metrics.avg_likelihood_to_try}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </section>
      ) : null}

      <section className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
        {loading ? (
          <p className="text-sm text-slate-400">Loading research history...</p>
        ) : tab === "interviews" ? (
          interviews.length === 0 ? (
            <p className="text-sm text-slate-400">No saved interview sessions found.</p>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {interviews.map((iv) => (
                <div key={iv.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-white">{iv.title}</p>
                    <p className="text-xs text-slate-400">
                      {projectMap[iv.project_id] || "Project"} • {iv.message_count} messages •{" "}
                      {new Date(iv.updated_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/interviews/${iv.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-violet-300 hover:border-violet-500/40"
                    >
                      Reopen Interview
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleDelete("interviews", iv.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === "simulations" ? (
          simulations.length === 0 ? (
            <p className="text-sm text-slate-400">No multi-agent simulations found.</p>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {simulations.map((sim) => (
                <div key={sim.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-white">{sim.question}</p>
                    <p className="text-xs text-slate-400">
                      {projectMap[sim.project_id] || "Project"} • {sim.responses.length} responses •{" "}
                      {new Date(sim.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/projects/${sim.project_id}/simulations`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-violet-300"
                    >
                      Open Panel
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleDelete("simulations", sim.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === "concepts" ? (
          concepts.length === 0 ? (
            <p className="text-sm text-slate-400">No concept tests recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {concepts.map((ct) => (
                <div key={ct.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-white">{ct.concept_title}</p>
                    <p className="text-xs text-slate-400">
                      {projectMap[ct.project_id] || "Project"} • Appeal{" "}
                      {ct.summary_metrics.avg_overall_appeal}/10 •{" "}
                      {new Date(ct.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300">
                      <input
                        type="checkbox"
                        checked={compareConceptIds.includes(ct.id)}
                        onChange={() => toggleConceptCompare(ct.id)}
                        className="rounded border-slate-600 bg-slate-800 text-violet-500"
                      />
                      Compare
                    </label>
                    <Link
                      to={`/projects/${ct.project_id}/concept-tests`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-violet-300"
                    >
                      Inspect
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleDelete("concepts", ct.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === "analyses" ? (
          analyses.length === 0 ? (
            <p className="text-sm text-slate-400">No saved analyses found.</p>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {analyses.map((an) => (
                <div key={an.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {projectMap[an.project_id] || "Project"} —{" "}
                      {an.source_counts.total_texts_analyzed} responses
                    </p>
                    <p className="line-clamp-1 text-xs text-slate-400">{an.executive_summary}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/projects/${an.project_id}/analyses`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-violet-300"
                    >
                      Review Analysis
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleDelete("analyses", an.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : reports.length === 0 ? (
          <p className="text-sm text-slate-400">No saved reports found.</p>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {reports.map((rep) => (
              <div key={rep.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-white">{rep.title}</p>
                  <p className="text-xs text-slate-400">
                    {projectMap[rep.project_id] || "Project"} •{" "}
                    {new Date(rep.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/projects/${rep.project_id}/reports`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-violet-300"
                  >
                    Open Report
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleDelete("reports", rep.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
