import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  FlaskConical,
  Play,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SimulationBadge } from "../components/personas/SimulationBadge";
import { conceptTestService } from "../services/conceptTestService";
import { personaService } from "../services/personaService";
import { projectService } from "../services/projectService";
import type { ConceptTest } from "../types/conceptTest";
import type { Persona } from "../types/persona";
import type { ResearchProject } from "../types/project";

export function ConceptTestingPage() {
  const { projectId: routeProjectId } = useParams<{ projectId?: string }>();
  const navigate = useNavigate();

  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(routeProjectId || "");
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [selectedPersonaIds, setSelectedPersonaIds] = useState<string[]>([]);

  const [conceptTitle, setConceptTitle] = useState("");
  const [targetFeature, setTargetFeature] = useState("");
  const [conceptDescription, setConceptDescription] = useState("");

  const [tests, setTests] = useState<ConceptTest[]>([]);
  const [activeTest, setActiveTest] = useState<ConceptTest | null>(null);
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

  const loadWorkspace = useCallback(async () => {
    if (!selectedProjectId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [personaRes, testRes] = await Promise.all([
        personaService.listForProject(selectedProjectId),
        conceptTestService.listForProject(selectedProjectId),
      ]);
      setPersonas(personaRes.items);
      setSelectedPersonaIds(personaRes.items.map((p) => p.id));
      setTests(testRes.items);
      setActiveTest(testRes.items[0] || null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load concept tests");
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const togglePersona = (id: string) => {
    setSelectedPersonaIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleRunTest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedProjectId || selectedPersonaIds.length === 0) return;
    setRunning(true);
    setError(null);
    try {
      const created = await conceptTestService.create(selectedProjectId, {
        concept_title: conceptTitle.trim(),
        target_feature: targetFeature.trim(),
        concept_description: conceptDescription.trim(),
        persona_ids: selectedPersonaIds,
      });
      setTests((prev) => [created, ...prev]);
      setActiveTest(created);
      setConceptTitle("");
      setTargetFeature("");
      setConceptDescription("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Concept evaluation failed");
    } finally {
      setRunning(false);
    }
  };

  const handleDeleteTest = async (test: ConceptTest) => {
    if (!window.confirm(`Delete concept test "${test.concept_title}"?`)) return;
    try {
      await conceptTestService.remove(test.id);
      const remaining = tests.filter((t) => t.id !== test.id);
      setTests(remaining);
      if (activeTest?.id === test.id) {
        setActiveTest(remaining[0] || null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete concept test");
    }
  };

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
          Product Concept & Feature Testing
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Evaluate proposed features across persona segments for appeal, usefulness, ease of use,
          value, and adoption concerns.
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
            onSubmit={handleRunTest}
            className="space-y-4 rounded-2xl border border-slate-800 bg-[#0d1528] p-5"
          >
            <div>
              <label htmlFor="ct-project" className="block text-xs font-medium text-slate-300">
                Research Project
              </label>
              <select
                id="ct-project"
                value={selectedProjectId}
                onChange={(e) => {
                  setSelectedProjectId(e.target.value);
                  if (routeProjectId) navigate(`/projects/${e.target.value}/concept-tests`);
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
              <label htmlFor="ct-title" className="block text-xs font-medium text-slate-300">
                Concept Title *
              </label>
              <input
                id="ct-title"
                type="text"
                required
                minLength={3}
                value={conceptTitle}
                onChange={(e) => setConceptTitle(e.target.value)}
                placeholder="e.g., Smart Fee Transparency Preview"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ct-feature" className="block text-xs font-medium text-slate-300">
                Target Feature *
              </label>
              <input
                id="ct-feature"
                type="text"
                required
                minLength={3}
                value={targetFeature}
                onChange={(e) => setTargetFeature(e.target.value)}
                placeholder="e.g., Personalized workout recommendations"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ct-desc" className="block text-xs font-medium text-slate-300">
                Concept Description *
              </label>
              <textarea
                id="ct-desc"
                rows={3}
                required
                minLength={10}
                value={conceptDescription}
                onChange={(e) => setConceptDescription(e.target.value)}
                placeholder="Describe how the feature works, user flow, and pricing/value promise..."
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-300">
                Evaluator Personas ({selectedPersonaIds.length}/{personas.length})
              </span>
              {personas.length === 0 ? (
                <Link
                  to={selectedProjectId ? `/projects/${selectedProjectId}/personas` : "/personas"}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate Personas First
                </Link>
              ) : (
                <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                  {personas.map((persona) => (
                    <label
                      key={persona.id}
                      className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-1.5 text-xs"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedPersonaIds.includes(persona.id)}
                          onChange={() => togglePersona(persona.id)}
                          className="rounded border-slate-600 bg-slate-800 text-violet-500"
                        />
                        <span className="text-slate-200">{persona.name}</span>
                      </span>
                      <span className="text-[11px] text-slate-400">{persona.segment_label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={running || selectedPersonaIds.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              {running ? "Evaluating Concept..." : "Run Concept Test"}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Tested Concepts ({tests.length})
            </h2>
            {loading ? (
              <p className="mt-3 text-xs text-slate-400">Loading concept tests...</p>
            ) : tests.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No concepts tested yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {tests.map((test) => (
                  <div
                    key={test.id}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3 ${
                      activeTest?.id === test.id
                        ? "border-violet-500/60 bg-violet-500/10"
                        : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveTest(test)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-semibold text-white">
                        {test.concept_title}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">{test.target_feature}</p>
                      <p className="mt-1 font-mono text-[10px] text-violet-300">
                        Appeal {test.summary_metrics.avg_overall_appeal}/10 • Try{" "}
                        {test.summary_metrics.avg_likelihood_to_try}/10
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteTest(test)}
                      aria-label={`Delete ${test.concept_title}`}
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

        <section className="space-y-6 lg:col-span-8">
          {!activeTest ? (
            <div className="flex min-h-[440px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-[#0d1528]/60 p-10 text-center">
              <FlaskConical className="h-10 w-10 text-violet-400" />
              <h2 className="mt-3 text-lg font-semibold text-white">
                Evaluate a Product Concept or Feature
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-400">
                Submit a concept on the left to collect structured ratings, concerns, and segment
                comparisons from your synthetic personas.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold text-white">{activeTest.concept_title}</h2>
                    <p className="mt-0.5 text-xs font-medium text-violet-300">
                      Feature: {activeTest.target_feature}
                    </p>
                  </div>
                  <SimulationBadge
                    generationMode={activeTest.evaluations[0]?.generation_mode || "demo"}
                  />
                </div>
                <p className="mt-3 text-sm text-slate-300">{activeTest.concept_description}</p>

                <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>{activeTest.disclaimer}</span>
                </div>

                {/* Overall Mean KPIs */}
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {[
                    { label: "Appeal", val: activeTest.summary_metrics.avg_overall_appeal },
                    { label: "Usefulness", val: activeTest.summary_metrics.avg_perceived_usefulness },
                    { label: "Ease of Use", val: activeTest.summary_metrics.avg_ease_of_use },
                    { label: "Expected Value", val: activeTest.summary_metrics.avg_expected_value },
                    { label: "Sim. Try Score", val: activeTest.summary_metrics.avg_likelihood_to_try },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-center"
                    >
                      <p className="text-[11px] text-slate-400">{kpi.label}</p>
                      <p className="mt-1 font-mono text-xl font-bold text-white">
                        {kpi.val}
                        <span className="text-xs text-slate-500">/10</span>
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Segment Comparison Chart */}
              {activeTest.segment_comparison.length > 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
                  <div className="flex items-center gap-2 text-base font-semibold text-white">
                    <BarChart3 className="h-4 w-4 text-violet-400" />
                    Segment Comparison (Simulated Scores 1–10)
                  </div>
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={activeTest.segment_comparison}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="segment_label" stroke="#94a3b8" fontSize={11} />
                        <YAxis domain={[0, 10]} stroke="#94a3b8" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#0f172a",
                            borderColor: "#334155",
                            color: "#f8fafc",
                            fontSize: "12px",
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                        <Bar
                          dataKey="avg_overall_appeal"
                          name="Appeal"
                          fill="#8b5cf6"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="avg_perceived_usefulness"
                          name="Usefulness"
                          fill="#38bdf8"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="avg_likelihood_to_try"
                          name="Sim. Try Score"
                          fill="#10b981"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : null}

              {/* Individual Persona Concept Evaluations */}
              <div className="space-y-3">
                <h3 className="text-base font-semibold text-white">
                  Per-Persona Evaluations ({activeTest.evaluations.length})
                </h3>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {activeTest.evaluations.map((ev) => (
                    <article
                      key={ev.persona_id}
                      className="rounded-xl border border-slate-800 bg-[#0d1528] p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-white">{ev.persona_name}</p>
                          <p className="text-xs text-violet-300">
                            {ev.segment_label} • Tech: {ev.technology_familiarity}
                          </p>
                        </div>
                        <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-violet-200">
                          Appeal {ev.overall_appeal}/10
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-[11px]">
                        <div className="rounded bg-slate-900/70 p-1.5">
                          <span className="block text-slate-400">Useful</span>
                          <span className="font-mono text-white">{ev.perceived_usefulness}</span>
                        </div>
                        <div className="rounded bg-slate-900/70 p-1.5">
                          <span className="block text-slate-400">Ease</span>
                          <span className="font-mono text-white">{ev.ease_of_use}</span>
                        </div>
                        <div className="rounded bg-slate-900/70 p-1.5">
                          <span className="block text-slate-400">Value</span>
                          <span className="font-mono text-white">{ev.expected_value}</span>
                        </div>
                        <div className="rounded bg-slate-900/70 p-1.5">
                          <span className="block text-slate-400">Try</span>
                          <span className="font-mono text-white">{ev.likelihood_to_try}</span>
                        </div>
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-slate-300">
                        {ev.summary_feedback}
                      </p>

                      <div className="mt-3 space-y-2 border-t border-slate-800/80 pt-3 text-xs">
                        <div>
                          <p className="font-semibold text-rose-300">Concerns</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-400">
                            {ev.concerns.map((c, idx) => (
                              <li key={idx}>{c}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="font-semibold text-emerald-300">Suggested Improvements</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-400">
                            {ev.suggested_improvements.map((s, idx) => (
                              <li key={idx}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
