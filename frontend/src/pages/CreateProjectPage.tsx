import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, FolderPlus, Plus, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { projectService } from "../services/projectService";

const PRESET_CATEGORIES = [
  "Food Delivery",
  "FinTech",
  "Health & Fitness",
  "SaaS / B2B",
  "E-Commerce",
  "EdTech",
  "Travel & Mobility",
  "Consumer Social",
];

export function CreateProjectPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [projectName, setProjectName] = useState("");
  const [productName, setProductName] = useState("");
  const [productCategory, setProductCategory] = useState("Food Delivery");
  const [productDescription, setProductDescription] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [ageRange, setAgeRange] = useState("20-45");
  const [geographicLocation, setGeographicLocation] = useState(
    user?.preferences.default_geographic_location || "United States"
  );
  const [researchObjective, setResearchObjective] = useState("");
  const [targetPersonaCount, setTargetPersonaCount] = useState(
    user?.preferences.default_persona_count || 4
  );
  const [questions, setQuestions] = useState<string[]>([
    "What problems do you currently face with existing solutions in this category?",
    "What would motivate you to try this product?",
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleQuestionChange = (index: number, value: string) => {
    setQuestions((prev) => prev.map((q, idx) => (idx === index ? value : q)));
  };

  const addQuestion = () => {
    if (questions.length < 20) {
      setQuestions((prev) => [...prev, ""]);
    }
  };

  const removeQuestion = (index: number) => {
    setQuestions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const created = await projectService.create({
        project_name: projectName.trim(),
        product_name: productName.trim(),
        product_description: productDescription.trim(),
        product_category: productCategory.trim(),
        target_audience: targetAudience.trim(),
        age_range: ageRange.trim(),
        geographic_location: geographicLocation.trim(),
        research_objective: researchObjective.trim(),
        research_questions: questions.map((q) => q.trim()).filter(Boolean),
        target_persona_count: Number(targetPersonaCount) || 4,
      });
      navigate(`/projects/${created.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create project");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-violet-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Projects
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-white">Create Research Project</h1>
          <p className="mt-1 text-sm text-slate-400">
            Define your product context, target audience, and research objectives.
          </p>
        </div>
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

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-800 bg-[#0d1528] p-6 shadow-xl"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="proj-name" className="block text-xs font-medium text-slate-300">
              Project Name *
            </label>
            <input
              id="proj-name"
              type="text"
              required
              minLength={3}
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g., QuickBite Delivery Discovery"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="prod-name" className="block text-xs font-medium text-slate-300">
              Product Name *
            </label>
            <input
              id="prod-name"
              type="text"
              required
              minLength={2}
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g., QuickBite"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="prod-cat" className="block text-xs font-medium text-slate-300">
              Product Category *
            </label>
            <input
              id="prod-cat"
              list="category-suggestions"
              required
              value={productCategory}
              onChange={(e) => setProductCategory(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
            <datalist id="category-suggestions">
              {PRESET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="age-range" className="block text-xs font-medium text-slate-300">
              Age Range *
            </label>
            <input
              id="age-range"
              type="text"
              required
              value={ageRange}
              onChange={(e) => setAgeRange(e.target.value)}
              placeholder="e.g., 21-45"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="persona-count" className="block text-xs font-medium text-slate-300">
              Synthetic Personas (1–12) *
            </label>
            <input
              id="persona-count"
              type="number"
              required
              min={1}
              max={12}
              value={targetPersonaCount}
              onChange={(e) => setTargetPersonaCount(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prod-desc" className="block text-xs font-medium text-slate-300">
            Product Description *
          </label>
          <textarea
            id="prod-desc"
            required
            minLength={10}
            rows={3}
            value={productDescription}
            onChange={(e) => setProductDescription(e.target.value)}
            placeholder="Describe what the product does, core value proposition, and pricing model..."
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="target-aud" className="block text-xs font-medium text-slate-300">
              Target Audience *
            </label>
            <input
              id="target-aud"
              type="text"
              required
              minLength={3}
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="e.g., College students, busy parents, remote workers"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="geo-loc" className="block text-xs font-medium text-slate-300">
              Geographic Location *
            </label>
            <input
              id="geo-loc"
              type="text"
              required
              value={geographicLocation}
              onChange={(e) => setGeographicLocation(e.target.value)}
              placeholder="e.g., United States, Major Metro Cities"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="res-obj" className="block text-xs font-medium text-slate-300">
            Research Objective *
          </label>
          <textarea
            id="res-obj"
            required
            minLength={5}
            rows={2}
            value={researchObjective}
            onChange={(e) => setResearchObjective(e.target.value)}
            placeholder="What decisions or hypotheses are you testing with synthetic users?"
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">Research Questions</span>
            <button
              type="button"
              onClick={addQuestion}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-violet-300 hover:border-violet-500/40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Question
            </button>
          </div>
          {questions.map((question, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => handleQuestionChange(idx, e.target.value)}
                placeholder={`Research question #${idx + 1}`}
                aria-label={`Research question ${idx + 1}`}
                className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
              {questions.length > 1 ? (
                <button
                  type="button"
                  onClick={() => removeQuestion(idx)}
                  aria-label={`Remove question ${idx + 1}`}
                  className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
          <Link
            to="/projects"
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-60"
          >
            <FolderPlus className="h-4 w-4" />
            {submitting ? "Creating..." : "Create Project"}
          </button>
        </div>
      </form>
    </div>
  );
}
