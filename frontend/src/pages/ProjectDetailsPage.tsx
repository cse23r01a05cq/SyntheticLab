import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Edit3,
  FileBarChart,
  FlaskConical,
  MessageSquare,
  Save,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { projectService } from "../services/projectService";
import type { ProjectStatus, ResearchProject } from "../types/project";

export function ProjectDetailsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  const [project, setProject] = useState<ResearchProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Editable state
  const [projectName, setProjectName] = useState("");
  const [productName, setProductName] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [ageRange, setAgeRange] = useState("");
  const [geographicLocation, setGeographicLocation] = useState("");
  const [researchObjective, setResearchObjective] = useState("");
  const [targetPersonaCount, setTargetPersonaCount] = useState(4);
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [questionsText, setQuestionsText] = useState("");

  const syncFormFields = (data: ResearchProject) => {
    setProjectName(data.project_name);
    setProductName(data.product_name);
    setProductCategory(data.product_category);
    setProductDescription(data.product_description);
    setTargetAudience(data.target_audience);
    setAgeRange(data.age_range);
    setGeographicLocation(data.geographic_location);
    setResearchObjective(data.research_objective);
    setTargetPersonaCount(data.target_persona_count);
    setStatus(data.status);
    setQuestionsText(data.research_questions.join("\n"));
  };

  const loadProject = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await projectService.get(projectId);
      setProject(data);
      syncFormFields(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load research project");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!projectId) return;
    setSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      const updated = await projectService.update(projectId, {
        project_name: projectName.trim(),
        product_name: productName.trim(),
        product_category: productCategory.trim(),
        product_description: productDescription.trim(),
        target_audience: targetAudience.trim(),
        age_range: ageRange.trim(),
        geographic_location: geographicLocation.trim(),
        research_objective: researchObjective.trim(),
        target_persona_count: Number(targetPersonaCount) || 4,
        status,
        research_questions: questionsText
          .split("\n")
          .map((q) => q.trim())
          .filter(Boolean),
      });
      setProject(updated);
      syncFormFields(updated);
      setEditing(false);
      setSaveMessage("Project changes saved to MongoDB.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save project updates");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!projectId || !project) return;
    if (
      !window.confirm(
        `Delete "${project.project_name}" permanently along with all associated research artifacts?`
      )
    ) {
      return;
    }
    try {
      await projectService.remove(projectId);
      navigate("/projects", { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete project");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-[#0d1528]" />
        <div className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-[#0d1528]" />
      </div>
    );
  }

  if (error && !project) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-violet-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects
        </Link>
        <div className="flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      </div>
    );
  }

  if (!project) return null;

  const moduleCards = [
    {
      label: "Synthetic Personas",
      count: `${project.counts.personas} / ${project.target_persona_count}`,
      description: "Generate, compare, and manage AI user archetypes",
      icon: Users,
      to: `/projects/${project.id}/personas`,
    },
    {
      label: "1-on-1 Interviews",
      count: String(project.counts.interviews),
      description: "Interactive stateful persona interviews",
      icon: MessageSquare,
      to: `/projects/${project.id}/interviews`,
    },
    {
      label: "Multi-Agent Panels",
      count: String(project.counts.simulations),
      description: "Parallel cross-persona questioning & synthesis",
      icon: Bot,
      to: `/projects/${project.id}/simulations`,
    },
    {
      label: "Concept Tests",
      count: String(project.counts.concept_tests),
      description: "Structured feature appeal & risk scoring",
      icon: FlaskConical,
      to: `/projects/${project.id}/concept-tests`,
    },
    {
      label: "Research Reports",
      count: String(project.counts.reports),
      description: "13-section synthesis & PDF export",
      icon: FileBarChart,
      to: `/projects/${project.id}/reports`,
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-violet-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Research Projects
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-white">{project.project_name}</h1>
            <span className="rounded-md bg-violet-500/15 px-2.5 py-0.5 text-xs font-medium text-violet-300">
              {project.product_category}
            </span>
            <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs capitalize text-slate-300">
              {project.status}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditing((prev) => !prev);
              setSaveMessage(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-violet-500/40"
          >
            {editing ? <X className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
            {editing ? "Cancel Edit" : "Edit Project"}
          </button>
          <button
            type="button"
            onClick={() => void handleDelete()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>

      {saveMessage ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{saveMessage}</span>
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 text-rose-400" />
          <span>{error}</span>
        </div>
      ) : null}

      {editing ? (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-slate-800 bg-[#0d1528] p-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-pname" className="block text-xs font-medium text-slate-300">
                Project Name
              </label>
              <input
                id="edit-pname"
                type="text"
                required
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="edit-prod" className="block text-xs font-medium text-slate-300">
                Product Name
              </label>
              <input
                id="edit-prod"
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="edit-cat" className="block text-xs font-medium text-slate-300">
                Category
              </label>
              <input
                id="edit-cat"
                type="text"
                required
                value={productCategory}
                onChange={(e) => setProductCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="edit-age" className="block text-xs font-medium text-slate-300">
                Age Range
              </label>
              <input
                id="edit-age"
                type="text"
                required
                value={ageRange}
                onChange={(e) => setAgeRange(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="edit-pcount" className="block text-xs font-medium text-slate-300">
                Target Personas
              </label>
              <input
                id="edit-pcount"
                type="number"
                min={1}
                max={12}
                value={targetPersonaCount}
                onChange={(e) => setTargetPersonaCount(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="edit-status" className="block text-xs font-medium text-slate-300">
                Status
              </label>
              <select
                id="edit-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-aud" className="block text-xs font-medium text-slate-300">
                Target Audience
              </label>
              <input
                id="edit-aud"
                type="text"
                required
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="edit-geo" className="block text-xs font-medium text-slate-300">
                Geographic Location
              </label>
              <input
                id="edit-geo"
                type="text"
                required
                value={geographicLocation}
                onChange={(e) => setGeographicLocation(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-desc" className="block text-xs font-medium text-slate-300">
              Product Description
            </label>
            <textarea
              id="edit-desc"
              rows={3}
              required
              value={productDescription}
              onChange={(e) => setProductDescription(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="edit-obj" className="block text-xs font-medium text-slate-300">
              Research Objective
            </label>
            <textarea
              id="edit-obj"
              rows={2}
              required
              value={researchObjective}
              onChange={(e) => setResearchObjective(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="edit-qs" className="block text-xs font-medium text-slate-300">
              Research Questions (one per line)
            </label>
            <textarea
              id="edit-qs"
              rows={4}
              value={questionsText}
              onChange={(e) => setQuestionsText(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#0d1528] p-6 lg:col-span-2">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Product Overview — {project.product_name}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                {project.product_description}
              </p>
            </div>
            <div className="border-t border-slate-800/80 pt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Research Objective
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                {project.research_objective}
              </p>
            </div>
            <div className="border-t border-slate-800/80 pt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Core Research Questions ({project.research_questions.length})
              </h2>
              {project.research_questions.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-300">
                  {project.research_questions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">No research questions added yet.</p>
              )}
            </div>
          </section>

          <aside className="space-y-3 rounded-2xl border border-slate-800 bg-[#0d1528] p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Target Audience Specs
            </h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-slate-400">Audience Segment</dt>
                <dd className="mt-0.5 text-slate-200">{project.target_audience}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Age Range</dt>
                <dd className="mt-0.5 font-mono text-slate-200">{project.age_range}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Geographic Location</dt>
                <dd className="mt-0.5 text-slate-200">{project.geographic_location}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Target Synthetic Personas</dt>
                <dd className="mt-0.5 font-mono text-violet-300">
                  {project.target_persona_count}
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      )}

      {/* Research Module Launchpad */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-white">Project Research Modules</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {moduleCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                to={card.to}
                className="rounded-xl border border-slate-800 bg-[#0d1528] p-4 transition hover:border-violet-500/40"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="font-mono text-sm font-semibold text-white">{card.count}</span>
                </div>
                <p className="mt-3 text-sm font-semibold text-white">{card.label}</p>
                <p className="mt-1 text-xs text-slate-400">{card.description}</p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
