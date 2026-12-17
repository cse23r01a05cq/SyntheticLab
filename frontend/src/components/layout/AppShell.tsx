import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Bot,
  BrainCircuit,
  FileBarChart,
  FlaskConical,
  FolderKanban,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Sparkles,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  phaseBadge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Platform Overview", to: "/", icon: Sparkles },
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "Projects", to: "/projects", icon: FolderKanban },
  { label: "Personas", to: "/personas", icon: Users },
  { label: "AI Interviews", to: "/interviews", icon: MessageSquare },
  { label: "Multi-Agent Sim", to: "/simulations", icon: Bot },
  { label: "Concept Testing", to: "/concept-tests", icon: FlaskConical },
  { label: "AI Analysis", to: "/analyses", icon: BrainCircuit },
  { label: "Analytics", to: "/analytics", icon: BarChart3 },
  { label: "Reports", to: "/reports", icon: FileBarChart },
  { label: "History", to: "/history", icon: History },
  { label: "System Status", to: "/status", icon: Activity, phaseBadge: "Live" },
  { label: "Settings", to: "/settings", icon: Settings },
];

interface AppShellProps {
  children: ReactNode;
  aiModeLabel?: string;
}

export function AppShell({ children, aiModeLabel = "AI Simulation Mode" }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleLogout = async () => {
    await logout();
    setDrawerOpen(false);
    navigate("/login");
  };

  const navContent = (
    <nav aria-label="Primary Navigation" className="flex flex-1 flex-col gap-1 px-3 py-4">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isPrimaryRoute = !item.to.includes("?");
        return (
          <NavLink
            key={item.label}
            to={item.to}
            onClick={() => setDrawerOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isPrimaryRoute && isActive
                  ? "bg-violet-500/15 text-violet-200 ring-1 ring-violet-500/30"
                  : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className="flex items-center gap-2.5"
                  aria-current={isPrimaryRoute && isActive ? "page" : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0 text-violet-400" />
                  <span>{item.label}</span>
                </span>
                {item.phaseBadge ? (
                  <span className="rounded-md bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                    {item.phaseBadge}
                  </span>
                ) : null}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-[100dvh] bg-[#080d1a] text-slate-100">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800/80 bg-[#0c1324] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-800/80 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600/20 ring-1 ring-violet-500/40">
            <Sparkles className="h-4 w-4 text-violet-300" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">SyntheticLab</p>
            <p className="text-[11px] text-slate-400">Synthetic User Research</p>
          </div>
        </div>
        {navContent}
        <div className="space-y-3 border-t border-slate-800/80 p-4">
          {isAuthenticated && user ? (
            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
              <p className="truncate text-xs font-semibold text-white">{user.full_name}</p>
              <p className="truncate text-[11px] text-slate-400">{user.email}</p>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-rose-500/40 hover:text-rose-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : null}
          <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200/90">
            <p className="font-semibold text-amber-200">AI Simulation Notice</p>
            <p className="mt-1 leading-relaxed text-amber-200/75">
              Outputs are synthetic simulations and never replace real human user validation.
            </p>
          </div>
        </div>
      </aside>

      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-slate-800 bg-[#0c1324] shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
              <span className="text-sm font-semibold text-white">SyntheticLab</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {navContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-800/80 bg-[#080d1a]/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg border border-slate-800 p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="hidden text-sm font-medium text-slate-300 sm:inline">
              AI-Powered Product Research Workspace
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-200">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
              {aiModeLabel}
            </span>
            {!isAuthenticated ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-violet-500/40"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-500"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Register
                </Link>
              </div>
            ) : (
              <Link
                to="/dashboard"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-500/40"
              >
                {user?.full_name}
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
