import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  CheckSquare,
  Layers,
  Play,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { SimulationBadge } from "../components/personas/SimulationBadge";
import { personaService } from "../services/personaService";
import { projectService } from "../services/projectService";
import { simulationService } from "../services/simulationService";
import type { Persona } from "../types/persona";
import type { ResearchProject } from "../types/project";
import type { SimulationSession } from "../types/simulation";

export function MultiAgentSimulationPage() {
  const { projectId: routeProjectId } = useParams<{ projectId?: string }>();
  const navigate = useNavigate();

  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(routeProjectId || "");
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [selectedPersonaIds, setSelectedPersonaIds] = useState<string[]>([]);

  const [question, setQuestion] = useState("");
  const [sessions, setSessions] = useState<SimulationSession[]>([]);
  const [activeSession, setActiveSession] = useState<SimulationSession | null>(null);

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
      const [personaRes, simRes] = await Promise.all([
        personaService.listForProject(selectedProjectId),
        simulationService.listForProject(selectedProjectId),
      ]);
      setPersonas(personaRes.items);
      setSelectedPersonaIds(personaRes.items.map((p) => p.id));
      setSessions(simRes.items);
      setActiveSession(simRes.items[0] || null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load simulation workspace");
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const activeProject = projects.find((p) => p.id === selectedProjectId) || null;

  const togglePersona = (id: string) => {
    setSelectedPersonaIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleRunSimulation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedProjectId || selectedPersonaIds.length === 0 || !question.trim()) return;
    setRunning(true);
    setError(null);
    try {
      const created = await simulationService.create(
        selectedProjectId,
        question.trim(),
        selectedPersonaIds
      );
      setSessions((prev) => [created, ...prev]);
      setActiveSession(created);
      setQuestion("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Multi-agent simulation failed");
    } finally {
      setRunning(false);
    }
  };

  const handleDeleteSession = async (session: SimulationSession) => {
    if (!window.confirm("Delete this simulation session?")) return;
    try {
      await simulationService.remove(session.id);
      const remaining = sessions.filter((s) => s.id !== session.id);
      setSessions(remaining);
      if (activeSession?.id === session.id) {
        setActiveSession(remaining[0] || null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete simulation");
    }
  };

  const aggregationSections = activeSession
    ? [
        {
          title: "Common Preferences",
          items: activeSession.aggregated_analysis.common_preferences,
          accent: "text-emerald-300",
        },
        {
          title: "Different Opinions",
          items: activeSession.aggregated_analysis.different_opinions,
          accent: "text-sky-300",
        },
        {
          title: "Frequent Problems",
          items: activeSession.aggregated_analysis.frequent_problems,
          accent: "text-rose-300",
        },
        {
          title: "Positive Reactions",
          items: activeSession.aggregated_analysis.positive_reactions,
          accent: "text-emerald-300",
        },
        {
          title: "Negative Reactions",
          items: activeSession.aggregated_analysis.negative_reactions,
          accent: "text-amber-300",
        },
        {
          title: "Feature Requests",
          items: activeSession.aggregated_analysis.feature_requests,
          accent: "text-violet-300",
        },
        {
          title: "Potential Objections",
          items: activeSession.aggregated_analysis.potential_objections,
          accent: "text-rose-300",
        },
      ]
    : [];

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
          Multi-Agent Research Simulation
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Ask one research question across multiple synthetic personas concurrently and compare
          divergent segment reactions.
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
        {/* Left Configuration & History */}
        <aside className="space-y-5 lg:col-span-4">
          <form
            onSubmit={handleRunSimulation}
            className="space-y-4 rounded-2xl border border-slate-800 bg-[#0d1528] p-5"
          >
            <div>
              <label htmlFor="sim-project" className="block text-xs font-medium text-slate-300">
                Research Project
              </label>
              <select
                id="sim-project"
                value={selectedProjectId}
                onChange={(e) => {
                  setSelectedProjectId(e.target.value);
                  if (routeProjectId) navigate(`/projects/${e.target.value}/simulations`);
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
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">
                  Select Panel Personas ({selectedPersonaIds.length}/{personas.length})
                </span>
                {personas.length > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPersonaIds(
                        selectedPersonaIds.length === personas.length
                          ? []
                          : personas.map((p) => p.id)
                      )
                    }
                    className="text-[11px] font-medium text-violet-300 hover:text-violet-200"
                  >
                    {selectedPersonaIds.length === personas.length ? "Clear" : "Select All"}
                  </button>
                ) : null}
              </div>

              {personas.length === 0 ? (
                <Link
                  to={selectedProjectId ? `/projects/${selectedProjectId}/personas` : "/personas"}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate Personas First
                </Link>
              ) : (
                <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {personas.map((persona) => (
                    <label
                      key={persona.id}
                      className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs hover:border-slate-700"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedPersonaIds.includes(persona.id)}
                          onChange={() => togglePersona(persona.id)}
                          className="rounded border-slate-600 bg-slate-800 text-violet-500"
                        />
                        <span className="font-medium text-slate-200">{persona.name}</span>
                      </span>
                      <span className="text-[11px] text-slate-400">{persona.segment_label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="sim-question" className="block text-xs font-medium text-slate-300">
                Research Question
              </label>
              <textarea
                id="sim-question"
                rows={3}
                required
                minLength={5}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask all selected personas the same product or pricing question..."
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
              {activeProject?.research_questions.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeProject.research_questions.slice(0, 3).map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setQuestion(q)}
                      className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-left text-[11px] text-slate-300 hover:border-violet-500/40"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={running || selectedPersonaIds.length === 0 || !question.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              {running ? "Running Panel..." : "Run Multi-Agent Panel"}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Simulation History ({sessions.length})
            </h2>
            {loading ? (
              <p className="mt-3 text-xs text-slate-400">Loading panels...</p>
            ) : sessions.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No simulation runs recorded yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {sessions.map((session) => (
                  <div
                    key={session.id}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3 ${
                      activeSession?.id === session.id
                        ? "border-violet-500/60 bg-violet-500/10"
                        : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveSession(session)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="line-clamp-2 text-xs font-medium text-white">
                        {session.question}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {session.responses.length} persona responses
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSession(session)}
                      aria-label="Delete simulation session"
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

        {/* Right Panel: Separate Responses + Aggregated Synthesis */}
        <section className="space-y-6 lg:col-span-8">
          {!activeSession ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-[#0d1528]/60 p-10 text-center">
              <Bot className="h-10 w-10 text-violet-400" />
              <h2 className="mt-3 text-lg font-semibold text-white">
                Run a Multi-Agent Research Simulation
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-400">
                Select multiple personas and submit a question to inspect independent responses
                alongside cross-segment synthesis.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-300">
                    <CheckSquare className="h-3.5 w-3.5" />
                    Panel Question
                  </span>
                  <SimulationBadge
                    generationMode={activeSession.responses[0]?.generation_mode || "demo"}
                  />
                </div>
                <h2 className="mt-2 text-lg font-semibold text-white">{activeSession.question}</h2>
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>{activeSession.disclaimer}</span>
                </div>
              </div>

              {/* Aggregated Synthesis */}
              <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
                <div className="flex items-center gap-2 text-base font-semibold text-white">
                  <Layers className="h-4 w-4 text-violet-400" />
                  Aggregated Cross-Persona Analysis
                </div>
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {aggregationSections.map((sec) => (
                    <div
                      key={sec.title}
                      className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-4"
                    >
                      <h3 className={`text-xs font-semibold uppercase tracking-wider ${sec.accent}`}>
                        {sec.title}
                      </h3>
                      {sec.items.length > 0 ? (
                        <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-300">
                          {sec.items.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-xs text-slate-500">None identified.</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Individual Persona Responses */}
              <div className="space-y-3">
                <h3 className="text-base font-semibold text-white">
                  Individual Persona Responses ({activeSession.responses.length})
                </h3>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {activeSession.responses.map((resp) => (
                    <article
                      key={resp.persona_id}
                      className="rounded-xl border border-slate-800 bg-[#0d1528] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-white">{resp.persona_name}</p>
                          <p className="text-xs text-violet-300">
                            {resp.segment_label} • Tech: {resp.technology_familiarity}
                          </p>
                        </div>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${
                            resp.sentiment_label === "positive"
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                              : resp.sentiment_label === "negative"
                                ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                                : "border-slate-700 bg-slate-800 text-slate-300"
                          }`}
                        >
                          {resp.sentiment_label}
                        </span>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-slate-200">{resp.answer}</p>
                      {resp.error_detail ? (
                        <p className="mt-2 text-xs text-rose-300">Error: {resp.error_detail}</p>
                      ) : null}
                      <div className="mt-3 border-t border-slate-800/80 pt-2">
                        <SimulationBadge generationMode={resp.generation_mode} compact />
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
