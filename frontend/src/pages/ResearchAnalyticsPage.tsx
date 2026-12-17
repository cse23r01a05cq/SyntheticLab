import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bot,
  FolderKanban,
  FolderPlus,
  MessageSquare,
  PieChart as PieChartIcon,
  ShieldAlert,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analyticsService } from "../services/analyticsService";
import { projectService } from "../services/projectService";
import type { AnalyticsOverview } from "../types/analytics";
import type { ResearchProject } from "../types/project";

const SENTIMENT_COLORS = ["#10b981", "#64748b", "#f43f5e"];

function EmptyChartBox({ message }: { message: string }) {
  return (
    <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-6 text-center text-xs text-slate-400">
      {message}
    </div>
  );
}

export function ResearchAnalyticsPage() {
  const { projectId: routeProjectId } = useParams<{ projectId?: string }>();
  const navigate = useNavigate();

  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(routeProjectId || "");
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    projectService
      .list({ page: 1, page_size: 50 })
      .then((res) => setProjects(res.items))
      .catch(() => {
        // Non-blocking
      });
  }, []);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = selectedProjectId
        ? await analyticsService.getForProject(selectedProjectId)
        : await analyticsService.getOverview();
      setData(overview);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const kpiCards = data
    ? [
        { label: "Research Projects", value: data.kpis.total_projects, icon: FolderKanban },
        { label: "Synthetic Personas", value: data.kpis.total_personas, icon: Users },
        { label: "Simulated Interviews", value: data.kpis.total_interviews, icon: MessageSquare },
        { label: "Multi-Agent Panels", value: data.kpis.total_simulations, icon: Bot },
        {
          label: "Analyzed Responses",
          value: data.kpis.total_analyzed_responses,
          icon: Activity,
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Research Analytics</h1>
          <p className="mt-1 text-sm text-slate-400">
            Real metrics computed directly from your stored synthetic research sessions.
          </p>
        </div>

        <select
          value={selectedProjectId}
          onChange={(e) => {
            const val = e.target.value;
            setSelectedProjectId(val);
            navigate(val ? `/projects/${val}/analytics` : "/analytics");
          }}
          aria-label="Filter analytics by project"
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

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-24 animate-pulse rounded-xl border border-slate-800 bg-[#0d1528]"
            />
          ))}
        </div>
      ) : !data || !data.has_data ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0d1528]/60 p-12 text-center">
          <BarChart3 className="mx-auto h-10 w-10 text-violet-400" />
          <h2 className="mt-4 text-lg font-semibold text-white">No research data recorded yet</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            Analytics charts populate automatically from real stored personas, interviews,
            simulations, and concept tests—no placeholder metrics are fabricated.
          </p>
          <Link
            to="/projects/new"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500"
          >
            <FolderPlus className="h-4 w-4" />
            Create Your First Project
          </Link>
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {kpiCards.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="rounded-xl border border-slate-800 bg-[#0d1528] p-4"
                >
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>{kpi.label}</span>
                    <Icon className="h-4 w-4 text-violet-400" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold text-white">{kpi.value}</p>
                </div>
              );
            })}
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>{data.disclaimer}</span>
          </div>

          {/* Row 1: Sentiment Distribution + Research Activity */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <PieChartIcon className="h-4 w-4 text-violet-400" />
                Sentiment Distribution
              </div>
              {data.sentiment_distribution.length === 0 ? (
                <div className="mt-4">
                  <EmptyChartBox message="Run interviews, simulations, or concept tests to measure response sentiment." />
                </div>
              ) : (
                <div className="mt-4 h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.sentiment_distribution}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {data.sentiment_distribution.map((_, idx) => (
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
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Activity className="h-4 w-4 text-violet-400" />
                Research Activity Timeline
              </div>
              {data.research_activity.length === 0 ? (
                <div className="mt-4">
                  <EmptyChartBox message="No timed research sessions recorded yet." />
                </div>
              ) : (
                <div className="mt-4 h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.research_activity}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                      <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          color: "#f8fafc",
                          fontSize: "12px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Area
                        type="monotone"
                        dataKey="interviews"
                        name="Interviews"
                        stroke="#8b5cf6"
                        fill="#8b5cf6"
                        fillOpacity={0.25}
                      />
                      <Area
                        type="monotone"
                        dataKey="simulations"
                        name="Simulations"
                        stroke="#38bdf8"
                        fill="#38bdf8"
                        fillOpacity={0.2}
                      />
                      <Area
                        type="monotone"
                        dataKey="concept_tests"
                        name="Concept Tests"
                        stroke="#10b981"
                        fill="#10b981"
                        fillOpacity={0.2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>

          {/* Row 2: Common Pain Points + Popular Feature Requests */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
              <h2 className="text-sm font-semibold text-rose-300">Common Pain Points</h2>
              {data.common_pain_points.length === 0 ? (
                <div className="mt-4">
                  <EmptyChartBox message="No recurring pain points aggregated yet." />
                </div>
              ) : (
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.common_pain_points}
                      layout="vertical"
                      margin={{ left: 10, right: 16 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis type="number" allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={160}
                        stroke="#cbd5e1"
                        fontSize={11}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          color: "#f8fafc",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="count" name="Mentions" fill="#f43f5e" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
              <h2 className="text-sm font-semibold text-violet-300">Popular Feature Requests</h2>
              {data.popular_feature_requests.length === 0 ? (
                <div className="mt-4">
                  <EmptyChartBox message="No feature requests aggregated yet." />
                </div>
              ) : (
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.popular_feature_requests}
                      layout="vertical"
                      margin={{ left: 10, right: 16 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis type="number" allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={160}
                        stroke="#cbd5e1"
                        fontSize={11}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          color: "#f8fafc",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="count" name="Mentions" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>

          {/* Row 3: Persona Segment Comparison */}
          <section className="rounded-2xl border border-slate-800 bg-[#0d1528] p-5">
            <h2 className="text-sm font-semibold text-white">
              Persona Segment Comparison
            </h2>
            {data.persona_comparison.length === 0 ? (
              <div className="mt-4">
                <EmptyChartBox message="Generate synthetic personas to compare audience segments." />
              </div>
            ) : (
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.persona_comparison}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="segment_label" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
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
                      dataKey="persona_count"
                      name="Personas"
                      fill="#38bdf8"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="avg_concept_appeal"
                      name="Avg Concept Appeal (1-10)"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
