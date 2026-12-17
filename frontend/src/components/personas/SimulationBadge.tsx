import { Bot } from "lucide-react";

interface SimulationBadgeProps {
  generationMode?: string;
  compact?: boolean;
}

export function SimulationBadge({
  generationMode = "demo",
  compact = false,
}: SimulationBadgeProps) {
  const isDemo = generationMode === "demo";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium ${
        isDemo
          ? "border-amber-500/35 bg-amber-500/10 text-amber-200"
          : "border-violet-500/35 bg-violet-500/10 text-violet-200"
      } ${compact ? "text-[10px]" : "text-xs"}`}
    >
      <Bot className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
      {isDemo ? "AI-Simulated (Demo Mode)" : `AI-Simulated (${generationMode})`}
    </span>
  );
}
