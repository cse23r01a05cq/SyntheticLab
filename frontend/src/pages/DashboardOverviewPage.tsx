import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bot,
  FlaskConical,
  FolderKanban,
  FolderPlus,
  MessageSquare,
  Settings,
  UserCheck,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { analyticsService } from "../services/analyticsService";
import { projectService } from "../services/projectService";
import type { AnalyticsOverview } from "../types/analytics";
import type { ResearchProject } from "../types/project";

export function DashboardOverviewPage() {
  const { user } = useAuth();
  const [recentProjects, setRecentProjects] = useState<ResearchProject[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      projectService.list({ page: 1, page_size: 4 }),
      analyticsService.getOverview(),
    ])
      .then(([projRes, analyticsRes]) => {
        if (active) {
          setRecentProjects(projRes.items);
          setAnalytics(analyticsRes);
        }
      })
      .catch(() => {
        // Non-blocking
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const kpis = analytics?.kpis;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#101935] via-[#0d1528] to-[#130f29] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <UserCheck className="h-3.5 w-3.5" />
              Authenticated Workspace
            </span>
            <h1 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
              Welcome, {user?.full_name}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              {user?.role}
              {user?.organization ? ` • ${user.organization}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/projects/new"
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-500"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              New Research Project
            </Link>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-violet-500/40"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Analytics
            </Link>
            <Link
              to="/settings"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-violet-500/40"
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </Link>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Projects", value: kpis?.total_projects ?? 0, icon: FolderKanban, to: "/projects" },
          { label: "Synthetic Personas", value: kpis?.total_personas ?? 0, icon: Users, to: "/personas" },
          { label: "Interviews", value: kpis?.total_interviews ?? 0, icon: MessageSquare, to: "/interviews" },
          { label: "Analyzed Responses", value: kpis?.total_analyzed_responses ?? 0, icon: BarChart3, to: "/analytics" },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="rounded-xl border border-slate-800 bg-[#0d1528] p-5 transition hover:border-violet-500/40"
            >
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{card.label}</span>
                <Icon className="h-4 w-4 text-violet-400" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-white">
                {loading ? "—" : card.value}
              </p>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-800 bg-[#0d1528] p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-violet-400" />
              <h2 className="text-base font-semibold text-white">Recent Research Projects</h2>
            </div>
            <Link to="/projects" className="text-xs font-medium text-violet-300 hover:text-violet-200">
              View All
            </Link>
          </div>

          {loading ? (
            <p className="mt-4 text-sm text-slate-400">Loading projects...</p>
          ) : recentProjects.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-slate-700 p-6 text-center">
              <p className="text-sm text-slate-300">You have no research projects yet.</p>
              <Link
                to="/projects/new"
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Create First Project
              </Link>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-800/80">
              {recentProjects.map((project) => (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm transition hover:text-violet-300"
                >
                  <div>
                    <p className="font-medium text-white">{project.project_name}</p>
                    <p className="text-xs text-slate-400">
                      {project.product_name} • {project.product_category}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-400">
                    {project.counts.personas}/{project.target_persona_count} personas
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-xl border border-slate-800 bg-[#0d1528] p-5">
          <h2 className="text-base font-semibold text-white">Quick Workflows</h2>
          {[
            { label: "Generate Personas", to: "/personas", icon: Users },
            { label: "Run 1-on-1 Interview", to: "/interviews", icon: MessageSquare },
            { label: "Multi-Agent Panel", to: "/simulations", icon: Bot },
            { label: "Test Product Concept", to: "/concept-tests", icon: FlaskConical },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                to={item.to}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3.5 py-2.5 text-xs font-medium text-slate-200 transition hover:border-violet-500/40"
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5 text-violet-400" />
                  {item.label}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
              </Link>
            );
          })}
        </section>
      </div>
    </div>
  );
}
