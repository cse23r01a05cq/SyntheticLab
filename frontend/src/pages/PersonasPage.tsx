import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  GitCompare,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { SimulationBadge } from "../components/personas/SimulationBadge";
import { personaService } from "../services/personaService";
import { projectService } from "../services/projectService";
import type { Persona } from "../types/persona";
import type { ResearchProject } from "../types/project";

export function PersonasPage() {
  const { projectId: routeProjectId } = useParams<{ projectId?: string }>();
  const navigate = useNavigate();

  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(routeProjectId || "");
  const [personas, setPersonas] = useState<Persona[]>([]);

  const [search, setSearch] = useState("");
  const [segmentFilter, setSegmentFilter] = useState("");
  const [techFilter, setTechFilter] = useState("");

  const [generateCount, setGenerateCount] = useState(4);
  const [focusSegmentsInput, setFocusSegmentsInput] = useState("");
  const [replaceExisting, setReplaceExisting] = useState(false);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [busyPersonaId, setBusyPersonaId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  useEffect(() => {
    if (routeProjectId) {
      setSelectedProjectId(routeProjectId);
    }
  }, [routeProjectId]);

  useEffect(() => {
    projectService
      .list({ page: 1, page_size: 50 })
      .then((res) => {
        setProjects(res.items);
        if (!routeProjectId && res.items.length > 0 && !selectedProjectId) {
          setSelectedProjectId(res.items[0].id);
          setGenerateCount(res.items[0].target_persona_count);
        } else if (routeProjectId) {
          const match = res.items.find((p) => p.id === routeProjectId);
          if (match) setGenerateCount(match.target_persona_count);
        }
      })
      .catch(() => {
        // Handled on main fetch
      });
  }, [routeProjectId, selectedProjectId]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  const loadPersonas = useCallback(async () => {
    if (!selectedProjectId) {
      setPersonas([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await personaService.listForProject(selectedProjectId, {
        search,
        segment: segmentFilter,
        tech_familiarity: techFilter,
      });
      setPersonas(res.items);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load personas");
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, search, segmentFilter, techFilter]);

  useEffect(() => {
    void loadPersonas();
  }, [loadPersonas]);

  const handleGenerate = async () => {
    if (!selectedProjectId) return;
    setGenerating(true);
    setError(null);
    try {
      const focus_segments = focusSegmentsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await personaService.generateForProject(selectedProjectId, {
        count: Number(generateCount) || 4,
        focus_segments,
        replace_existing: replaceExisting,
      });
      setCompareIds([]);
      await loadPersonas();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Persona generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const handleRegenerate = async (personaId: string) => {
    setBusyPersonaId(personaId);
    setError(null);
    try {
      await personaService.regenerate(personaId);
      await loadPersonas();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to regenerate persona");
    } finally {
      setBusyPersonaId(null);
    }
  };

  const handleDelete = async (persona: Persona) => {
    if (!window.confirm(`Delete synthetic persona "${persona.name}"?`)) return;
    setBusyPersonaId(persona.id);
    setError(null);
    try {
      await personaService.remove(persona.id);
      setCompareIds((prev) => prev.filter((id) => id !== persona.id));
      await loadPersonas();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete persona");
    } finally {
      setBusyPersonaId(null);
    }
  };

  const toggleCompare = (personaId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(personaId)) {
        return prev.filter((id) => id !== personaId);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), personaId];
      }
      return [...prev, personaId];
    });
  };

  const comparedPersonas = useMemo(
    () => personas.filter((p) => compareIds.includes(p.id)),
    [personas, compareIds]
  );

  const uniqueSegments = useMemo(
    () => Array.from(new Set(personas.map((p) => p.segment_label))).sort(),
    [personas]
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          {routeProjectId ? (
            <Link
              to={`/projects/${routeProjectId}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-violet-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Project
            </Link>
          ) : null}
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            AI Synthetic Persona Generator
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Generate diverse, behaviorally consistent synthetic users tailored to your product
            research project.
          </p>
        </div>

        {compareIds.length >= 2 ? (
          <button
            type="button"
            onClick={() => setShowCompare((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg border border-violet-500/40 bg-violet-500/15 px-4 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
          >
            <GitCompare className="h-4 w-4" />
            {showCompare ? "Hide Comparison" : `Compare Selected (${compareIds.length})`}
          </button>
        ) : null}
      </div>

      {/* Project Selection & Generator Controls */}
      {projects.length === 0 && !loading ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0d1528]/60 p-8 text-center">
          <Users className="mx-auto h-10 w-10 text-violet-400" />
          <h2 className="mt-3 text-lg font-semibold text-white">Create a project first</h2>
          <p className="mt-1 text-sm text-slate-400">
            Synthetic personas are generated around a specific product and target audience.
          </p>
          <Link
            to="/projects/new"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500"
          >
            Create Research Project
          </Link>
        </div>
      ) : (
        <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <label htmlFor="persona-project" className="block text-xs font-medium text-slate-300">
                Research Project
              </label>
              <select
                id="persona-project"
                value={selectedProjectId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedProjectId(id);
                  setCompareIds([]);
                  if (routeProjectId) navigate(`/projects/${id}/personas`);
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project_name} ({p.product_name})
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="gen-count" className="block text-xs font-medium text-slate-300">
                Count (1–12)
              </label>
              <input
                id="gen-count"
                type="number"
                min={1}
                max={12}
                value={generateCount}
                onChange={(e) => setGenerateCount(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-4">
              <label htmlFor="focus-segs" className="block text-xs font-medium text-slate-300">
                Focus Segments (optional, comma-separated)
              </label>
              <input
                id="focus-segs"
                type="text"
                value={focusSegmentsInput}
                onChange={(e) => setFocusSegmentsInput(e.target.value)}
                placeholder="e.g., College Students, Busy Parents"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="flex items-end lg:col-span-2">
              <button
                type="button"
                disabled={generating || !selectedProjectId}
                onClick={() => void handleGenerate()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-60"
              >
                <Sparkles className={`h-4 w-4 ${generating ? "animate-spin" : ""}`} />
                {generating ? "Generating..." : "Generate"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="rounded border-slate-700 bg-slate-900 text-violet-600"
              />
              Replace existing personas in this project before generating
            </label>
            {activeProject ? (
              <span>
                Target Audience: <strong className="text-slate-200">{activeProject.target_audience}</strong>{" "}
                • Age {activeProject.age_range}
              </span>
            ) : null}
          </div>
        </section>
      )}

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Side-by-Side Comparison Matrix */}
      {showCompare && comparedPersonas.length >= 2 ? (
        <section className="overflow-x-auto rounded-2xl border border-violet-500/35 bg-[#0d1528] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              Persona Comparison ({comparedPersonas.length} selected)
            </h2>
            <button
              type="button"
              onClick={() => setShowCompare(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close comparison"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4 font-medium">Dimension</th>
                {comparedPersonas.map((p) => (
                  <th key={p.id} className="py-2 pr-4 font-semibold text-white">
                    {p.name} ({p.age})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-300">
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Segment</td>
                {comparedPersonas.map((p) => (
                  <td key={p.id} className="py-2.5 pr-4 text-violet-300">
                    {p.segment_label}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Occupation & Income</td>
                {comparedPersonas.map((p) => (
                  <td key={p.id} className="py-2.5 pr-4">
                    {p.occupation} • {p.income_range}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Tech Familiarity</td>
                {comparedPersonas.map((p) => (
                  <td key={p.id} className="py-2.5 pr-4">
                    {p.technology_familiarity}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Decision Style</td>
                {comparedPersonas.map((p) => (
                  <td key={p.id} className="py-2.5 pr-4">
                    {p.decision_making_behavior}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Key Pain Point</td>
                {comparedPersonas.map((p) => (
                  <td key={p.id} className="py-2.5 pr-4">
                    {p.frustrations_pain_points[0]}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Primary Expectation</td>
                {comparedPersonas.map((p) => (
                  <td key={p.id} className="py-2.5 pr-4">
                    {p.product_expectations[0]}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </section>
      ) : null}

      {/* Filter Bar */}
      {selectedProjectId ? (
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-[#0d1528] p-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, occupation, location..."
              aria-label="Search personas"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pr-3 pl-9 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
          <select
            value={segmentFilter}
            onChange={(e) => setSegmentFilter(e.target.value)}
            aria-label="Filter by segment"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
          >
            <option value="">All Segments</option>
            {uniqueSegments.map((seg) => (
              <option key={seg} value={seg}>
                {seg}
              </option>
            ))}
          </select>
          <select
            value={techFilter}
            onChange={(e) => setTechFilter(e.target.value)}
            aria-label="Filter by technology familiarity"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
          >
            <option value="">All Tech Familiarity Levels</option>
            <option value="Low">Low</option>
            <option value="Moderate">Moderate</option>
            <option value="High">High</option>
            <option value="Power User">Power User</option>
          </select>
        </div>
      ) : null}

      {/* Persona Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-56 animate-pulse rounded-xl border border-slate-800 bg-[#0d1528]/70"
            />
          ))}
        </div>
      ) : personas.length === 0 && selectedProjectId ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0d1528]/60 p-10 text-center">
          <Users className="mx-auto h-10 w-10 text-violet-400" />
          <h2 className="mt-3 text-lg font-semibold text-white">No synthetic personas yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
            Click <strong>Generate</strong> above to create diverse AI-simulated user personas for
            this research project.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {personas.map((persona) => {
            const selectedForCompare = compareIds.includes(persona.id);
            const isBusy = busyPersonaId === persona.id;
            return (
              <article
                key={persona.id}
                className={`flex flex-col justify-between rounded-xl border bg-[#0d1528] p-5 transition ${
                  selectedForCompare
                    ? "border-violet-500/70 ring-1 ring-violet-500/30"
                    : "border-slate-800 hover:border-violet-500/40"
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-semibold text-white">
                          <Link
                            to={`/personas/${persona.id}`}
                            className="hover:text-violet-300 hover:underline"
                          >
                            {persona.name}
                          </Link>
                        </h2>
                        <span className="font-mono text-xs text-slate-400">Age {persona.age}</span>
                      </div>
                      <p className="text-xs text-slate-400">
                        {persona.occupation} • {persona.location}
                      </p>
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300">
                      <input
                        type="checkbox"
                        checked={selectedForCompare}
                        onChange={() => toggleCompare(persona.id)}
                        className="rounded border-slate-600 bg-slate-800 text-violet-500"
                      />
                      Compare
                    </label>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-xs font-medium text-violet-300">
                      {persona.segment_label}
                    </span>
                    <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs text-slate-300">
                      Tech: {persona.technology_familiarity}
                    </span>
                    <SimulationBadge generationMode={persona.generation_mode} compact />
                  </div>

                  <p className="mt-3 text-sm text-slate-300">{persona.lifestyle}</p>

                  <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-slate-800/80 bg-slate-900/50 p-3 text-xs">
                    <div>
                      <span className="font-semibold text-slate-300">Top Goal: </span>
                      <span className="text-slate-400">{persona.goals_motivations[0]}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-300">Key Frustration: </span>
                      <span className="text-slate-400">{persona.frustrations_pain_points[0]}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                  <Link
                    to={`/personas/${persona.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-violet-200"
                  >
                    Full Dossier
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRegenerate(persona.id)}
                      title="Regenerate persona"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:border-violet-500/40 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3 w-3 ${isBusy ? "animate-spin" : ""}`} />
                      Regenerate
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(persona)}
                      aria-label={`Delete ${persona.name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
