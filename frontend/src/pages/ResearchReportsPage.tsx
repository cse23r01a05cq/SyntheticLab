import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Download,
  FileBarChart,
  FilePlus2,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { projectService } from "../services/projectService";
import { reportService } from "../services/reportService";
import type { ResearchProject } from "../types/project";
import type { ResearchReport } from "../types/report";

export function ResearchReportsPage() {
  const { projectId: routeProjectId } = useParams<{ projectId?: string }>();
  const navigate = useNavigate();

  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(routeProjectId || "");
  const [reports, setReports] = useState<ResearchReport[]>([]);
  const [activeReport, setActiveReport] = useState<ResearchReport | null>(null);
  const [customTitle, setCustomTitle] = useState("");

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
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
        // Non-blocking
      });
  }, [routeProjectId, selectedProjectId]);

  const loadReports = useCallback(async () => {
    if (!selectedProjectId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await reportService.listForProject(selectedProjectId);
      setReports(res.items);
      setActiveReport(res.items[0] || null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load research reports");
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleGenerateReport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedProjectId) return;
    setGenerating(true);
    setError(null);
    try {
      const created = await reportService.generate(
        selectedProjectId,
        customTitle.trim() || undefined
      );
      setReports((prev) => [created, ...prev]);
      setActiveReport(created);
      setCustomTitle("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to generate report");
    } finally {
      setGenerating(false);
    }
  };

  const handleExportPdf = async (report: ResearchReport) => {
    setDownloadingId(report.id);
    setError(null);
    try {
      await reportService.downloadPdf(report.id, `syntheticlab-${report.id}.pdf`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "PDF export failed");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (report: ResearchReport) => {
    if (!window.confirm(`Delete report "${report.title}"?`)) return;
    try {
      await reportService.remove(report.id);
      const remaining = reports.filter((r) => r.id !== report.id);
      setReports(remaining);
      if (activeReport?.id === report.id) {
        setActiveReport(remaining[0] || null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete report");
    }
  };

  const snap = activeReport?.report_snapshot;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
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
          Research Reports & PDF Export
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Generate structured 13-section synthetic research reports with full methodology
          disclosures and exportable PDF deliverables.
        </p>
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
        <aside className="space-y-5 lg:col-span-4">
          <form
            onSubmit={handleGenerateReport}
            className="space-y-4 rounded-2xl border border-slate-800 bg-[#0d1528] p-5"
          >
            <div>
              <label htmlFor="rep-project" className="block text-xs font-medium text-slate-300">
                Research Project
              </label>
              <select
                id="rep-project"
                value={selectedProjectId}
                onChange={(e) => {
                  setSelectedProjectId(e.target.value);
                  if (routeProjectId) navigate(`/projects/${e.target.value}/reports`);
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              >
                {projects.length === 0 ? <option value="">No projects yet</option> : null}
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rep-title" className="block text-xs font-medium text-slate-300">
                Report Title (optional)
              </label>
              <input
                id="rep-title"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g., Q1 Discovery Synthesis Report"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={generating || !selectedProjectId}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
            >
              <FilePlus2 className="h-4 w-4" />
              {generating ? "Generating Report..." : "Generate 13-Section Report"}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Saved Reports ({reports.length})
            </h2>
            {loading ? (
              <p className="mt-3 text-xs text-slate-400">Loading reports...</p>
            ) : reports.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No reports generated yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {reports.map((report) => (
                  <div
                    key={report.id}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3 ${
                      activeReport?.id === report.id
                        ? "border-violet-500/60 bg-violet-500/10"
                        : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveReport(report)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-semibold text-white">{report.title}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                        {new Date(report.created_at).toLocaleString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(report)}
                      aria-label={`Delete ${report.title}`}
                      className="rounded p-1 text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        <section className="space-y-5 lg:col-span-8">
          {!activeReport || !snap ? (
            <div className="flex min-h-[440px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-[#0d1528]/60 p-10 text-center">
              <FileBarChart className="h-10 w-10 text-violet-400" />
              <h2 className="mt-3 text-lg font-semibold text-white">
                Generate a Comprehensive Research Report
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-400">
                Compile project context, synthetic personas, transcripts, sentiment analysis,
                segment comparisons, and synthetic limitations into a downloadable PDF.
              </p>
            </div>
          ) : (
            <div className="space-y-5 rounded-2xl border border-slate-800 bg-[#0d1528] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-white">{activeReport.title}</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Generated {new Date(activeReport.created_at).toLocaleString()} • AI-Simulated
                    Exploratory Deliverable
                  </p>
                </div>
                <button
                  type="button"
                  disabled={downloadingId === activeReport.id}
                  onClick={() => void handleExportPdf(activeReport)}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-60"
                >
                  <Download className="h-4 w-4" />
                  {downloadingId === activeReport.id ? "Exporting PDF..." : "Export PDF"}
                </button>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <p>{activeReport.disclaimer}</p>
              </div>

              {/* 1-3 Overview, Objective, Target Audience */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-xs">
                  <h3 className="font-semibold text-violet-300">1. Research Project Overview</h3>
                  <dl className="mt-2 space-y-1.5">
                    {Object.entries(snap.project_overview).map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-slate-400">{k}</dt>
                        <dd className="text-slate-200">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-xs">
                    <h3 className="font-semibold text-violet-300">2. Research Objective</h3>
                    <p className="mt-1.5 text-slate-200">{snap.research_objective}</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-xs">
                    <h3 className="font-semibold text-violet-300">3. Target Audience</h3>
                    <dl className="mt-2 space-y-1">
                      {Object.entries(snap.target_audience).map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-2">
                          <dt className="text-slate-400">{k}</dt>
                          <dd className="text-right text-slate-200">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              </div>

              {/* 4. Persona Descriptions */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-xs">
                <h3 className="font-semibold text-violet-300">
                  4. Synthetic Persona Descriptions ({snap.persona_descriptions.length})
                </h3>
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {snap.persona_descriptions.map((p, idx) => (
                    <div key={idx} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                      <p className="font-semibold text-white">
                        {p.name} ({p.age}) — {p.segment_label}
                      </p>
                      <p className="text-slate-400">
                        {p.occupation} • Tech: {p.technology_familiarity}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5 & 6 Questions & Responses */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                  <h3 className="font-semibold text-violet-300">5. Interview Questions</h3>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-300">
                    {snap.interview_questions.map((q, idx) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                  <h3 className="font-semibold text-violet-300">
                    6. Persona Responses ({snap.persona_responses.length})
                  </h3>
                  <div className="mt-2 max-h-48 space-y-2 overflow-y-auto pr-1">
                    {snap.persona_responses.slice(0, 6).map((r, idx) => (
                      <div key={idx} className="rounded border border-slate-800 p-2">
                        <p className="font-semibold text-white">
                          [{r.source}] {r.persona_name} ({r.sentiment})
                        </p>
                        <p className="mt-0.5 text-slate-300">{r.answer}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 7-10 Sentiment, Pains, Features, Segments */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                  <h3 className="font-semibold text-violet-300">7. Sentiment Analysis</h3>
                  <p className="mt-2 text-slate-200">
                    Positive: {snap.sentiment_analysis.positive_pct ?? 0}% • Neutral:{" "}
                    {snap.sentiment_analysis.neutral_pct ?? 0}% • Negative:{" "}
                    {snap.sentiment_analysis.negative_pct ?? 0}% (Mean Score:{" "}
                    {snap.sentiment_analysis.average_score ?? 0})
                  </p>
                  <h4 className="mt-3 font-semibold text-rose-300">8. Common Pain Points</h4>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                    {snap.common_pain_points.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                  <h3 className="font-semibold text-violet-300">9. Feature Preferences</h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                    {snap.feature_preferences.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                  <h4 className="mt-3 font-semibold text-sky-300">
                    10. Audience Segment Comparison
                  </h4>
                  <ul className="mt-1 space-y-1 text-slate-300">
                    {snap.audience_segment_comparison.map((row, idx) => (
                      <li key={idx}>
                        <strong>{row.segment_label}</strong> ({row.response_count} msgs,{" "}
                        {row.dominant_sentiment})
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* 11-13 Improvements, Key Findings, Limitations */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                  <h3 className="font-semibold text-emerald-300">
                    11. Product Improvement Suggestions
                  </h3>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-300">
                    {snap.product_improvement_suggestions.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                  <h3 className="font-semibold text-violet-300">12. Key Findings</h3>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-300">
                    {snap.key_findings.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                  <h3 className="font-semibold text-amber-300">
                    13. Limitations of Synthetic Research
                  </h3>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-amber-100/90">
                    {snap.limitations_of_synthetic_research.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
