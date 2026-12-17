import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  BrainCircuit,
  Lightbulb,
  PieChart as PieChartIcon,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { SimulationBadge } from "../components/personas/SimulationBadge";
import { analysisService } from "../services/analysisService";
import { projectService } from "../services/projectService";
import type { ResearchAnalysis } from "../types/analysis";
import type { ResearchProject } from "../types/project";

const SENTIMENT_COLORS = ["#10b981", "#64748b", "#f43f5e"];

export function ResearchAnalysisPage() {
  const { projectId: routeProjectId } = useParams<{ projectId?: string }>();
  const navigate = useNavigate();

  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(routeProjectId || "");
  const [analyses, setAnalyses] = useState<ResearchAnalysis[]>([]);
  const [activeAnalysis, setActiveAnalysis] = useState<ResearchAnalysis | null>(null);

  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    projectService
      .list({ page: 1, page_size: 50 })
      .then((res) => {
        setProjects(res.items);
        if (!routeProjectId && res.items.length > 0 && !selectedProjectId) {
          setSelectedProjectId(res.items[0].id);
        }
      })
      .catch(() => {
        // Handled cleanly below
      });
  }, [routeProjectId, selectedProjectId]);

  const loadAnalyses = useCallback(async () => {
    if (!selectedProjectId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await analysisService.listForProject(selectedProjectId);
      setAnalyses(res.items);
      setActiveAnalysis(res.items[0] || null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load research analyses");
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    void loadAnalyses();
  }, [loadAnalyses]);

  const handleRunAnalysis = async () => {
    if (!selectedProjectId) return;
    setRunning(true);
    setError(null);
    try {
      const created = await analysisService.runForProject(selectedProjectId);
      setAnalyses((prev) => [created, ...prev]);
      setActiveAnalysis(created);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to run research analysis");
    } finally {
      setRunning(false);
    }
  };

  const handleDeleteAnalysis = async (analysis: ResearchAnalysis) => {
    if (!window.confirm("Delete this research analysis snapshot?")) return;
    try {
      await analysisService.remove(analysis.id);
      const remaining = analyses.filter((a) => a.id !== analysis.id);
      setAnalyses(remaining);
      if (activeAnalysis?.id === analysis.id) {
        setActiveAnalysis(remaining[0] || null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete analysis");
    }
  };

  const sentimentChartData = activeAnalysis
    ? [
        { name: "Positive", value: activeAnalysis.sentiment_breakdown.positive_count },
        { name: "Neutral", value: activeAnalysis.sentiment_breakdown.neutral_count },
        { name: "Negative", value: activeAnalysis.sentiment_breakdown.negative_count },
      ]
    : [];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          {selectedProjectId ? (
            <Link
              to={`/projects/${selectedProjectId}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-violet-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Project
            </Link>
          ) : null}
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            AI & NLP Research Analysis Engine
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Synthesize sentiment, pain points, feature requests, semantic theme clusters, and
            segment differences from actual stored research sessions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedProjectId}
            onChange={(e) => {
              setSelectedProjectId(e.target.value);
              if (routeProjectId) navigate(`/projects/${e.target.value}/analyses`);
            }}
            aria-label="Select research project"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
          >
            {projects.length === 0 ? <option value="">No projects yet</option> : null}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.project_name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={running || !selectedProjectId}
            onClick={() => void handleRunAnalysis()}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
          >
            <Sparkles className={`h-4 w-4 ${running ? "animate-spin" : ""}`} />
            {running ? "Analyzing..." : "Run New Analysis"}
          </button>
        </div>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="rounded-2xl border border-slate-800 bg-[#0d1528] p-4 lg:col-span-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Analysis Runs ({analyses.length})
          </h2>
          {loading ? (
            <p className="mt-3 text-xs text-slate-400">Loading analyses...</p>
          ) : analyses.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              No analyses run yet for this project. Run interviews, simulations, or concept tests
              first, then click <strong>Run New Analysis</strong>.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {analyses.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-3 ${
                    activeAnalysis?.id === item.id
                      ? "border-violet-500/60 bg-violet-500/10"
                      : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveAnalysis(item)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-xs font-semibold text-white">
                      {item.source_counts.total_texts_analyzed} responses analyzed
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAnalysis(item)}
                    aria-label="Delete analysis"
                    className="rounded p-1 text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </aside>

        <section className="space-y-6 lg:col-span-9">
          {!activeAnalysis ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-[#0d1528]/60 p-10 text-center">
              <BrainCircuit className="h-10 w-10 text-violet-400" />
              <h2 className="mt-3 text-lg font-semibold text-white">
                Synthesize Stored Research Evidence
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-400">
                Click <strong>Run New Analysis</strong> to compute sentiment distributions, TF-IDF
                semantic clusters, pain points, and product improvement opportunities from your real
                stored synthetic sessions.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-white">Executive Synthesis</h2>
                  <SimulationBadge generationMode={activeAnalysis.generation_mode} />
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-200">
                  {activeAnalysis.executive_summary}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: "Total Analyzed", val: activeAnalysis.source_counts.total_texts_analyzed },
                    { label: "Interview Replies", val: activeAnalysis.source_counts.interview_responses },
                    { label: "Panel Replies", val: activeAnalysis.source_counts.simulation_responses },
                    { label: "Concept Evals", val: activeAnalysis.source_counts.concept_evaluations },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className="rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                    >
                      <p className="text-[11px] text-slate-400">{s.label}</p>
                      <p className="mt-1 font-mono text-xl font-bold text-white">{s.val}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>{activeAnalysis.disclaimer}</span>
                </div>
              </div>

              {/* Sentiment & Improvement Opportunities */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <PieChartIcon className="h-4 w-4 text-violet-400" />
                    Sentiment Distribution (Mean Score:{" "}
                    {activeAnalysis.sentiment_breakdown.average_score})
                  </div>
                  <div className="mt-3 h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={sentimentChartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={78}
                          paddingAngle={3}
                        >
                          {sentimentChartData.map((_, idx) => (
                            <Cell key={idx} fill={SENTIMENT_COLORS[idx % SENTIMENT_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#0f172a",
                            borderColor: "#334155",
                            color: "#f8fafc",
                            fontSize: "12px",
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-300">
                      Positive: {activeAnalysis.sentiment_breakdown.positive_pct}%
                    </div>
                    <div className="rounded-lg bg-slate-800 p-2 text-slate-300">
                      Neutral: {activeAnalysis.sentiment_breakdown.neutral_pct}%
                    </div>
                    <div className="rounded-lg bg-rose-500/10 p-2 text-rose-300">
                      Negative: {activeAnalysis.sentiment_breakdown.negative_pct}%
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Lightbulb className="h-4 w-4 text-amber-300" />
                    Product Improvement Opportunities
                  </div>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
                    {activeAnalysis.improvement_opportunities.map((opp, idx) => (
                      <li key={idx}>{opp}</li>
                    ))}
                  </ul>
                  <h3 className="mt-5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Core User Expectations
                  </h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-slate-300">
                    {activeAnalysis.user_expectations.map((exp, idx) => (
                      <li key={idx}>{exp}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Pain Points & Requested Features */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
                  <h3 className="text-sm font-semibold text-rose-300">Common Pain Points</h3>
                  <div className="mt-3 space-y-2.5">
                    {activeAnalysis.common_pain_points.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white">{item.label}</span>
                          <span className="rounded bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] text-rose-300">
                            {item.mentions} mentions
                          </span>
                        </div>
                        {item.evidence_segments.length > 0 ? (
                          <p className="mt-1 text-[11px] text-slate-400">
                            Segments: {item.evidence_segments.join(", ")}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
                  <h3 className="text-sm font-semibold text-violet-300">
                    Frequently Requested Features
                  </h3>
                  <div className="mt-3 space-y-2.5">
                    {activeAnalysis.requested_features.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white">{item.label}</span>
                          <span className="rounded bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] text-violet-300">
                            {item.mentions} mentions
                          </span>
                        </div>
                        {item.evidence_segments.length > 0 ? (
                          <p className="mt-1 text-[11px] text-slate-400">
                            Segments: {item.evidence_segments.join(", ")}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Semantic Theme Clusters & Segment Differences */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
                  <h3 className="text-sm font-semibold text-sky-300">
                    Semantic Theme Clusters (TF-IDF Similarity)
                  </h3>
                  <div className="mt-3 space-y-3">
                    {activeAnalysis.semantic_clusters.map((cluster, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-white">
                            {cluster.cluster_title}
                          </span>
                          <span className="font-mono text-[11px] text-sky-300">
                            {cluster.response_count} responses
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-400">
                          Keywords: {cluster.keywords.join(", ")}
                        </p>
                        {cluster.sample_quotes[0] ? (
                          <p className="mt-1.5 text-xs italic text-slate-300">
                            &ldquo;{cluster.sample_quotes[0]}&rdquo;
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
                  <h3 className="text-sm font-semibold text-emerald-300">
                    Audience Segment Differences
                  </h3>
                  <div className="mt-3 space-y-3">
                    {activeAnalysis.segment_differences.map((seg, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-white">
                            {seg.segment_label}
                          </span>
                          <span className="text-[11px] capitalize text-slate-400">
                            {seg.response_count} msgs • {seg.dominant_sentiment}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-300">{seg.key_takeaway}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
