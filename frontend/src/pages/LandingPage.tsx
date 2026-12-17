import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  FileText,
  FlaskConical,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import type { HealthResponse } from "../types/system";

const CAPABILITIES = [
  {
    title: "Diverse Synthetic Personas",
    description:
      "Generate distinct user archetypes with realistic demographics, workflows, motivations, and frustrations.",
    icon: Users,
  },
  {
    title: "Stateful 1-on-1 Interviews",
    description:
      "Run multi-turn interviews where each persona maintains behavioral consistency across conversation history.",
    icon: MessageSquare,
  },
  {
    title: "Multi-Agent Research Panels",
    description:
      "Broadcast a single product question to multiple personas concurrently and synthesize cross-segment patterns.",
    icon: Bot,
  },
  {
    title: "Concept & Feature Testing",
    description:
      "Score appeal, usefulness, ease of use, and concerns across audience segments before building.",
    icon: FlaskConical,
  },
  {
    title: "NLP & AI Insight Extraction",
    description:
      "Structured sentiment breakdown, recurring pain points, feature requests, and improvement opportunities.",
    icon: Sparkles,
  },
  {
    title: "Executive PDF Reports",
    description:
      "Export transparent research reports complete with segment comparisons and simulation disclaimers.",
    icon: FileText,
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<HealthResponse>("/health")
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setHealthError(err instanceof Error ? err.message : "Backend unreachable");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <section className="rounded-2xl border border-slate-800/90 bg-gradient-to-br from-[#101935] via-[#0c1324] to-[#130f29] p-8 shadow-xl sm:p-10">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-200">
            <Sparkles className="h-3.5 w-3.5" />
            Phase 2 Auth & MongoDB Active
          </span>
          {health ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              API Online ({health.ai_mode}) • DB {health.database_connected ? "Connected" : "Offline"}
            </span>
          ) : healthError ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-300">
              API Offline: {healthError}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/70 px-3 py-1 text-xs text-slate-300">
              Checking backend health...
            </span>
          )}
        </div>

        <h1 className="mt-6 max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
          SyntheticLab — AI-Powered Synthetic Users for Product Research
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
          Design target audiences, generate diverse synthetic personas, conduct persistent AI
          interviews, run multi-agent panels, and synthesize structured product insights in one
          transparent research workspace.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-950/50 transition hover:bg-violet-500"
            >
              Open Research Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-950/50 transition hover:bg-violet-500"
              >
                Create Researcher Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-violet-500/40"
              >
                Sign In
              </Link>
            </>
          )}
          <Link
            to="/status"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/50 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:border-slate-700"
          >
            System Diagnostics
          </Link>
        </div>

        <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p>
            <strong>Research Transparency:</strong> All personas, interview responses, and concept
            scores are AI-simulated approximations. Synthetic feedback must not be presented as real
            human customer data or actual market demand.
          </p>
        </div>
      </section>

      <section aria-labelledby="capabilities-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="capabilities-heading" className="text-lg font-semibold text-white">
            Platform Architecture Modules
          </h2>
          <span className="text-xs text-slate-400">11-Phase Incremental Engineering Plan</span>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <article
                key={cap.title}
                className="rounded-xl border border-slate-800/90 bg-[#0d1528] p-5 transition hover:border-violet-500/40"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">{cap.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{cap.description}</p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
