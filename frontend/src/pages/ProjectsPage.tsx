import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  FolderKanban,
  FolderPlus,
  Globe,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { projectService } from "../services/projectService";
import type { ResearchProject } from "../types/project";

const CATEGORIES = [
  "",
  "Food Delivery",
  "FinTech",
  "Health & Fitness",
  "SaaS / B2B",
  "E-Commerce",
  "EdTech",
  "Travel & Mobility",
];

export function ProjectsPage() {
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 9;

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await projectService.list({
        page,
        page_size: pageSize,
        search,
        category,
        status: statusFilter,
      });
      setProjects(res.items);
      setTotal(res.total);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load research projects");
    } finally {
      setLoading(false);
    }
  }, [page, search, category, statusFilter]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const handleDelete = async (project: ResearchProject) => {
    if (
      !window.confirm(
        `Delete "${project.project_name}" and all its personas, interviews, and reports?`
      )
    ) {
      return;
    }
    setDeletingId(project.id);
    try {
      await projectService.remove(project.id);
      await loadProjects();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete project");
    } finally {
      setDeletingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Research Projects</h1>
          <p className="mt-1 text-sm text-slate-400">
            Organize product discovery studies, target audiences, and research questions.
          </p>
        </div>
        <Link
          to="/projects/new"
          className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500"
        >
          <FolderPlus className="h-4 w-4" />
          New Research Project
        </Link>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-[#0d1528] p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search projects, products, audience..."
            aria-label="Search research projects"
            className="w-full rounded-lg border border-slate-700 bg-slate-900/80 py-2 pr-3 pl-9 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <select
          value={category}
          onChange={(e) => {
            setPage(1);
            setCategory(e.target.value);
          }}
          aria-label="Filter by product category"
          className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
        >
          <option value="">All Categories</option>
          {CATEGORIES.filter(Boolean).map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          aria-label="Filter by project status"
          className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="completed">Completed</option>
          <option value="archived">Archived</option>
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

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-48 animate-pulse rounded-xl border border-slate-800 bg-[#0d1528]/70"
            />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0d1528]/60 p-10 text-center">
          <FolderKanban className="mx-auto h-10 w-10 text-violet-400" />
          <h2 className="mt-4 text-lg font-semibold text-white">No research projects found</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            Create your first product research project to define your target audience and prepare
            synthetic personas.
          </p>
          <Link
            to="/projects/new"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-500"
          >
            <FolderPlus className="h-4 w-4" />
            Create Research Project
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => (
              <article
                key={project.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0d1528] p-5 transition hover:border-violet-500/40"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-xs font-medium text-violet-300">
                      {project.product_category}
                    </span>
                    <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] capitalize text-slate-300">
                      {project.status}
                    </span>
                  </div>

                  <h2 className="mt-3 text-base font-semibold text-white">
                    <Link
                      to={`/projects/${project.id}`}
                      className="hover:text-violet-300 hover:underline"
                    >
                      {project.project_name}
                    </Link>
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-slate-400">
                    Product: {project.product_name}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-300">
                    {project.research_objective}
                  </p>
                </div>

                <div className="mt-4 space-y-3 border-t border-slate-800/80 pt-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-violet-400" />
                      {project.counts.personas}/{project.target_persona_count} personas
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Globe className="h-3.5 w-3.5 text-slate-500" />
                      {project.geographic_location}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <Link
                      to={`/projects/${project.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-violet-200"
                    >
                      Open Workspace
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      disabled={deletingId === project.id}
                      onClick={() => void handleDelete(project)}
                      aria-label={`Delete ${project.project_name}`}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-400">
              <span>
                Page {page} of {totalPages} ({total} total projects)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-200 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-200 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
