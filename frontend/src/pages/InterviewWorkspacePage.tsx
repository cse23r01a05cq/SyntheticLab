import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { SimulationBadge } from "../components/personas/SimulationBadge";
import { interviewService } from "../services/interviewService";
import { personaService } from "../services/personaService";
import { projectService } from "../services/projectService";
import type { InterviewDetail, InterviewSummary, SentimentLabel } from "../types/interview";
import type { Persona } from "../types/persona";
import type { ResearchProject } from "../types/project";

function sentimentBadgeClass(label: SentimentLabel | null) {
  if (label === "positive") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
  }
  if (label === "negative") {
    return "border-rose-500/30 bg-rose-500/10 text-rose-300";
  }
  return "border-slate-700 bg-slate-800/80 text-slate-300";
}

export function InterviewWorkspacePage() {
  const { projectId: routeProjectId, interviewId: routeInterviewId } = useParams<{
    projectId?: string;
    interviewId?: string;
  }>();
  const [searchParams] = useSearchParams();
  const queryPersonaId = searchParams.get("personaId") || "";
  const navigate = useNavigate();

  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(routeProjectId || "");
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [selectedPersonaId, setSelectedPersonaId] = useState(queryPersonaId);

  const [interviews, setInterviews] = useState<InterviewSummary[]>([]);
  const [activeInterview, setActiveInterview] = useState<InterviewDetail | null>(null);

  const [question, setQuestion] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingSession, setLoadingSession] = useState(false);
  const [sending, setSending] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    projectService
      .list({ page: 1, page_size: 50 })
      .then((res) => {
        setProjects(res.items);
        if (!routeProjectId && !routeInterviewId && res.items.length > 0 && !selectedProjectId) {
          setSelectedProjectId(res.items[0].id);
        }
      })
      .catch(() => {
        // Handled cleanly below
      });
  }, [routeProjectId, routeInterviewId, selectedProjectId]);

  const loadSession = useCallback(async (id: string) => {
    setLoadingSession(true);
    setError(null);
    try {
      const detail = await interviewService.get(id);
      setActiveInterview(detail);
      setSelectedProjectId(detail.project_id);
      setSelectedPersonaId(detail.persona_id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load interview session");
    } finally {
      setLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    if (routeInterviewId) {
      void loadSession(routeInterviewId);
    }
  }, [routeInterviewId, loadSession]);

  const loadProjectContext = useCallback(async () => {
    if (!selectedProjectId) {
      setLoadingList(false);
      return;
    }
    setLoadingList(true);
    setError(null);
    try {
      const [personaRes, interviewRes] = await Promise.all([
        personaService.listForProject(selectedProjectId),
        interviewService.listForProject(selectedProjectId),
      ]);
      setPersonas(personaRes.items);
      setInterviews(interviewRes.items);

      if (queryPersonaId && personaRes.items.some((p) => p.id === queryPersonaId)) {
        setSelectedPersonaId(queryPersonaId);
      } else if (personaRes.items.length > 0) {
        setSelectedPersonaId((prev) =>
          personaRes.items.some((p) => p.id === prev) ? prev : personaRes.items[0].id
        );
      } else {
        setSelectedPersonaId("");
      }

      if (!routeInterviewId && interviewRes.items.length > 0) {
        const currentMatchesProject = activeInterview?.project_id === selectedProjectId;
        if (!currentMatchesProject) {
          await loadSession(interviewRes.items[0].id);
        }
      } else if (!routeInterviewId && interviewRes.items.length === 0) {
        setActiveInterview(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load interview workspace");
    } finally {
      setLoadingList(false);
    }
  }, [selectedProjectId, queryPersonaId, routeInterviewId, activeInterview?.project_id, loadSession]);

  useEffect(() => {
    void loadProjectContext();
  }, [loadProjectContext]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeInterview?.messages.length]);

  const handleStartInterview = async () => {
    if (!selectedProjectId || !selectedPersonaId) return;
    setCreating(true);
    setError(null);
    try {
      const created = await interviewService.create(selectedProjectId, selectedPersonaId);
      setActiveInterview(created);
      setInterviews((prev) => [created, ...prev]);
      navigate(`/interviews/${created.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to start interview");
    } finally {
      setCreating(false);
    }
  };

  const handleSendQuestion = async (promptText?: string) => {
    const text = (promptText ?? question).trim();
    if (!activeInterview || !text || sending) return;
    setSending(true);
    setError(null);
    if (!promptText) setQuestion("");

    try {
      const turn = await interviewService.askQuestion(activeInterview.id, text);
      setActiveInterview((prev) =>
        prev
          ? {
              ...prev,
              ...turn.interview,
              messages: [...prev.messages, turn.researcher_message, turn.persona_message],
            }
          : prev
      );
      setInterviews((prev) =>
        prev.map((item) => (item.id === turn.interview.id ? turn.interview : item))
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to get persona response");
      if (!promptText) setQuestion(text);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSendQuestion();
  };

  const handleDeleteInterview = async (interview: InterviewSummary) => {
    if (!window.confirm(`Delete "${interview.title}"?`)) return;
    try {
      await interviewService.remove(interview.id);
      const remaining = interviews.filter((i) => i.id !== interview.id);
      setInterviews(remaining);
      if (activeInterview?.id === interview.id) {
        if (remaining.length > 0) {
          await loadSession(remaining[0].id);
        } else {
          setActiveInterview(null);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete interview");
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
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
            AI Persona Interview Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Conduct stateful, profile-grounded interviews with individual synthetic personas.
          </p>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Sidebar: Project, New Interview, Saved Sessions */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0d1528] p-4">
            <div>
              <label htmlFor="int-project" className="block text-xs font-medium text-slate-300">
                Research Project
              </label>
              <select
                id="int-project"
                value={selectedProjectId}
                onChange={(e) => {
                  setSelectedProjectId(e.target.value);
                  setActiveInterview(null);
                  navigate(`/projects/${e.target.value}/interviews`);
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
              <label htmlFor="int-persona" className="block text-xs font-medium text-slate-300">
                Select Synthetic Persona
              </label>
              <select
                id="int-persona"
                value={selectedPersonaId}
                onChange={(e) => setSelectedPersonaId(e.target.value)}
                disabled={personas.length === 0}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none disabled:opacity-50"
              >
                {personas.length === 0 ? (
                  <option value="">No personas in this project</option>
                ) : (
                  personas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.segment_label})
                    </option>
                  ))
                )}
              </select>
            </div>

            {personas.length === 0 && selectedProjectId ? (
              <Link
                to={`/projects/${selectedProjectId}/personas`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Generate Personas First
              </Link>
            ) : (
              <button
                type="button"
                disabled={creating || !selectedPersonaId}
                onClick={() => void handleStartInterview()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-60"
              >
                <MessageSquarePlus className="h-4 w-4" />
                {creating ? "Starting..." : "Start New Interview"}
              </button>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0d1528] p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Interview History ({interviews.length})
            </h2>
            {loadingList ? (
              <p className="mt-3 text-xs text-slate-400">Loading sessions...</p>
            ) : interviews.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No interviews recorded for this project yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {interviews.map((item) => {
                  const isActive = activeInterview?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition ${
                        isActive
                          ? "border-violet-500/60 bg-violet-500/10"
                          : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          navigate(`/interviews/${item.id}`);
                          void loadSession(item.id);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-xs font-semibold text-white">
                          {item.persona_name}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          {item.persona_segment} • {item.message_count} msgs
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteInterview(item)}
                        aria-label={`Delete interview ${item.title}`}
                        className="rounded p-1 text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Right Panel: Interactive Interview Chat */}
        <section className="flex min-h-[580px] flex-col rounded-2xl border border-slate-800 bg-[#0d1528] lg:col-span-8">
          {loadingSession ? (
            <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-400">
              Loading interview transcript...
            </div>
          ) : !activeInterview ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <Bot className="h-10 w-10 text-violet-400" />
              <h2 className="mt-3 text-lg font-semibold text-white">
                Select or start a persona interview
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-400">
                Choose a synthetic persona on the left and click <strong>Start New Interview</strong>{" "}
                to test value propositions, pricing, and pain points.
              </p>
            </div>
          ) : (
            <>
              {/* Active Interview Header */}
              <div className="border-b border-slate-800 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-white">
                        {activeInterview.persona.name}, {activeInterview.persona.age}
                      </h2>
                      <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-xs font-medium text-violet-300">
                        {activeInterview.persona.segment_label}
                      </span>
                      <SimulationBadge
                        generationMode={activeInterview.persona.generation_mode}
                        compact
                      />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {activeInterview.persona.occupation} • Tech:{" "}
                      {activeInterview.persona.technology_familiarity}
                    </p>
                  </div>
                  <Link
                    to={`/personas/${activeInterview.persona.id}`}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-500/40"
                  >
                    View Dossier
                  </Link>
                </div>

                <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>
                    All replies below are AI-simulated persona responses, not real human interviews.
                  </span>
                </div>
              </div>

              {/* Transcript */}
              <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
                {activeInterview.messages.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                    Ask your first question below or pick a suggested research prompt.
                  </div>
                ) : (
                  activeInterview.messages.map((msg) => {
                    const isPersona = msg.role === "persona";
                    return (
                      <div
                        key={msg.id}
                        className={`flex gap-3 ${isPersona ? "justify-start" : "justify-end"}`}
                      >
                        {isPersona ? (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
                            <Bot className="h-4 w-4" />
                          </div>
                        ) : null}

                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                            isPersona
                              ? "border border-slate-800 bg-slate-900/90 text-slate-200"
                              : "bg-violet-600 text-white"
                          }`}
                        >
                          <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-semibold">
                              {isPersona ? `${activeInterview.persona.name} (AI-Simulated)` : "You"}
                            </span>
                            {isPersona && msg.sentiment_label ? (
                              <span
                                className={`rounded-full border px-1.5 py-0.5 text-[10px] capitalize ${sentimentBadgeClass(
                                  msg.sentiment_label
                                )}`}
                              >
                                {msg.sentiment_label}
                              </span>
                            ) : null}
                          </div>
                          <p>{msg.content}</p>
                        </div>

                        {!isPersona ? (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300">
                            <User className="h-4 w-4" />
                          </div>
                        ) : null}
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Suggested Questions & Input */}
              <div className="space-y-3 border-t border-slate-800 p-4">
                <div className="flex flex-wrap gap-1.5">
                  {activeInterview.suggested_questions.slice(0, 4).map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={sending}
                      onClick={() => void handleSendQuestion(q)}
                      className="rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1 text-left text-[11px] text-slate-300 transition hover:border-violet-500/40 hover:text-violet-200 disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={`Ask ${activeInterview.persona.name} a research question...`}
                    aria-label="Interview question"
                    disabled={sending}
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={sending || !question.trim()}
                    className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {sending ? "Thinking..." : "Send"}
                  </button>
                </form>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
