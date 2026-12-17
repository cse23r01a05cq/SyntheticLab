import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  MessageSquare,
  RefreshCw,
  Save,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { SimulationBadge } from "../components/personas/SimulationBadge";
import { personaService } from "../services/personaService";
import type { Persona, TechFamiliarity } from "../types/persona";

export function PersonaDetailsPage() {
  const { personaId } = useParams<{ personaId: string }>();
  const navigate = useNavigate();

  const [persona, setPersona] = useState<Persona | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState("");
  const [age, setAge] = useState(25);
  const [occupation, setOccupation] = useState("");
  const [location, setLocation] = useState("");
  const [education, setEducation] = useState("");
  const [incomeRange, setIncomeRange] = useState("");
  const [segmentLabel, setSegmentLabel] = useState("");
  const [techFamiliarity, setTechFamiliarity] = useState<TechFamiliarity>("Moderate");
  const [lifestyle, setLifestyle] = useState("");
  const [shoppingBehavior, setShoppingBehavior] = useState("");
  const [decisionBehavior, setDecisionBehavior] = useState("");
  const [communicationStyle, setCommunicationStyle] = useState("");
  const [goalsText, setGoalsText] = useState("");
  const [painPointsText, setPainPointsText] = useState("");
  const [preferencesText, setPreferencesText] = useState("");
  const [expectationsText, setExpectationsText] = useState("");
  const [traitsText, setTraitsText] = useState("");

  const syncFields = (p: Persona) => {
    setName(p.name);
    setAge(p.age);
    setOccupation(p.occupation);
    setLocation(p.location);
    setEducation(p.education);
    setIncomeRange(p.income_range);
    setSegmentLabel(p.segment_label);
    setTechFamiliarity(p.technology_familiarity);
    setLifestyle(p.lifestyle);
    setShoppingBehavior(p.shopping_behavior);
    setDecisionBehavior(p.decision_making_behavior);
    setCommunicationStyle(p.communication_style);
    setGoalsText(p.goals_motivations.join("\n"));
    setPainPointsText(p.frustrations_pain_points.join("\n"));
    setPreferencesText(p.product_preferences.join("\n"));
    setExpectationsText(p.product_expectations.join("\n"));
    setTraitsText(p.personality_traits.join(", "));
  };

  const loadPersona = useCallback(async () => {
    if (!personaId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await personaService.get(personaId);
      setPersona(data);
      syncFields(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load persona");
    } finally {
      setLoading(false);
    }
  }, [personaId]);

  useEffect(() => {
    void loadPersona();
  }, [loadPersona]);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!personaId) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const toLines = (val: string) =>
        val
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
      const updated = await personaService.update(personaId, {
        name: name.trim(),
        age: Number(age),
        occupation: occupation.trim(),
        location: location.trim(),
        education: education.trim(),
        income_range: incomeRange.trim(),
        segment_label: segmentLabel.trim(),
        technology_familiarity: techFamiliarity,
        lifestyle: lifestyle.trim(),
        shopping_behavior: shoppingBehavior.trim(),
        decision_making_behavior: decisionBehavior.trim(),
        communication_style: communicationStyle.trim(),
        goals_motivations: toLines(goalsText),
        frustrations_pain_points: toLines(painPointsText),
        product_preferences: toLines(preferencesText),
        product_expectations: toLines(expectationsText),
        personality_traits: traitsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      setPersona(updated);
      syncFields(updated);
      setEditing(false);
      setMessage("Synthetic persona profile updated.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update persona");
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerate = async () => {
    if (!personaId) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await personaService.regenerate(personaId);
      setPersona(updated);
      syncFields(updated);
      setMessage("Generated a fresh replacement synthetic persona.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to regenerate persona");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!personaId || !persona) return;
    if (!window.confirm(`Delete synthetic persona "${persona.name}"?`)) return;
    try {
      await personaService.remove(personaId);
      navigate(`/projects/${persona.project_id}/personas`, { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete persona");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="h-36 animate-pulse rounded-2xl border border-slate-800 bg-[#0d1528]" />
        <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-[#0d1528]" />
      </div>
    );
  }

  if (!persona) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          to="/personas"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-violet-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Personas
        </Link>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200">
          {error || "Persona not found."}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to={`/projects/${persona.project_id}/personas`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-violet-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Project Personas
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white">
              {persona.name}, {persona.age}
            </h1>
            <span className="rounded-md bg-violet-500/15 px-2.5 py-0.5 text-xs font-medium text-violet-300">
              {persona.segment_label}
            </span>
            <SimulationBadge generationMode={persona.generation_mode} />
          </div>
          <p className="mt-1 text-sm text-slate-400">
            {persona.occupation} • {persona.location}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/projects/${persona.project_id}/interviews?personaId=${persona.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Interview Persona
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRegenerate()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-violet-500/40 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
            Regenerate
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing((prev) => !prev);
              setMessage(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-violet-500/40"
          >
            {editing ? <X className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
            {editing ? "Cancel" : "Edit"}
          </button>
          <button
            type="button"
            onClick={() => void handleDelete()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <p>{persona.disclaimer}</p>
      </div>

      {message ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{message}</span>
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-300">Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Age</label>
              <input
                type="number"
                required
                min={16}
                max={90}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Segment Label</label>
              <input
                type="text"
                required
                value={segmentLabel}
                onChange={(e) => setSegmentLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Occupation</label>
              <input
                type="text"
                required
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Location</label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-300">Education</label>
              <input
                type="text"
                required
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Income Range</label>
              <input
                type="text"
                required
                value={incomeRange}
                onChange={(e) => setIncomeRange(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Tech Familiarity</label>
              <select
                value={techFamiliarity}
                onChange={(e) => setTechFamiliarity(e.target.value as TechFamiliarity)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                <option value="Low">Low</option>
                <option value="Moderate">Moderate</option>
                <option value="High">High</option>
                <option value="Power User">Power User</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Lifestyle</label>
              <textarea
                rows={2}
                value={lifestyle}
                onChange={(e) => setLifestyle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Shopping Behavior</label>
              <textarea
                rows={2}
                value={shoppingBehavior}
                onChange={(e) => setShoppingBehavior(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Decision-Making Behavior
              </label>
              <textarea
                rows={2}
                value={decisionBehavior}
                onChange={(e) => setDecisionBehavior(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Communication Style
              </label>
              <textarea
                rows={2}
                value={communicationStyle}
                onChange={(e) => setCommunicationStyle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Personality Traits (comma-separated)
            </label>
            <input
              type="text"
              value={traitsText}
              onChange={(e) => setTraitsText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Goals & Motivations (one per line)
              </label>
              <textarea
                rows={3}
                value={goalsText}
                onChange={(e) => setGoalsText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Frustrations & Pain Points (one per line)
              </label>
              <textarea
                rows={3}
                value={painPointsText}
                onChange={(e) => setPainPointsText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Product Preferences (one per line)
              </label>
              <textarea
                rows={3}
                value={preferencesText}
                onChange={(e) => setPreferencesText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Product Expectations (one per line)
              </label>
              <textarea
                rows={3}
                value={expectationsText}
                onChange={(e) => setExpectationsText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {busy ? "Saving..." : "Save Persona"}
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#0d1528] p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Demographics & Background
            </h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-slate-400">Education</dt>
                <dd className="text-slate-200">{persona.education}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Income Range</dt>
                <dd className="font-mono text-slate-200">{persona.income_range}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Technology Familiarity</dt>
                <dd className="text-violet-300">{persona.technology_familiarity}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Lifestyle</dt>
                <dd className="text-slate-300">{persona.lifestyle}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Personality Traits</dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {persona.personality_traits.map((trait) => (
                    <span
                      key={trait}
                      className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs text-slate-200"
                    >
                      {trait}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
          </div>

          <div className="space-y-5 rounded-2xl border border-slate-800 bg-[#0d1528] p-6 lg:col-span-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Shopping Behavior
                </h3>
                <p className="mt-1.5 text-sm text-slate-200">{persona.shopping_behavior}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Decision-Making Behavior
                </h3>
                <p className="mt-1.5 text-sm text-slate-200">{persona.decision_making_behavior}</p>
              </div>
            </div>

            <div className="border-t border-slate-800/80 pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Communication Style
              </h3>
              <p className="mt-1.5 text-sm text-slate-200">{persona.communication_style}</p>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-4 sm:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  Goals & Motivations
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-300">
                  {persona.goals_motivations.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                  Frustrations & Pain Points
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-300">
                  {persona.frustrations_pain_points.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-4 sm:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                  Product Preferences
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-300">
                  {persona.product_preferences.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Product Expectations
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-300">
                  {persona.product_expectations.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
