"""AI-powered structured product concept evaluator across synthetic persona groups."""

import asyncio
import logging
from collections import defaultdict
from typing import Any

from pydantic import BaseModel, Field, ValidationError

from app.schemas.concept_test import (
    ConceptSummaryMetrics,
    PersonaConceptEvaluation,
    SegmentComparisonRow,
)
from app.services.ai.llm_provider import LLMProvider, LLMServiceError

logger = logging.getLogger(__name__)


class _LLMConceptScorePayload(BaseModel):
    overall_appeal: float = Field(..., ge=1, le=10)
    perceived_usefulness: float = Field(..., ge=1, le=10)
    ease_of_use: float = Field(..., ge=1, le=10)
    expected_value: float = Field(..., ge=1, le=10)
    likelihood_to_try: float = Field(..., ge=1, le=10)
    concerns: list[str] = Field(..., min_length=1, max_length=5)
    suggested_improvements: list[str] = Field(..., min_length=1, max_length=5)
    summary_feedback: str = Field(..., min_length=10, max_length=1000)


class ConceptTesterService:
    """Evaluates a product concept/feature independently per persona and compares segments."""

    def __init__(self, llm_provider: LLMProvider | None = None) -> None:
        self.llm = llm_provider or LLMProvider()

    async def evaluate_concept(
        self,
        project: dict[str, Any],
        personas: list[dict[str, Any]],
        concept_title: str,
        target_feature: str,
        concept_description: str,
    ) -> tuple[list[PersonaConceptEvaluation], list[SegmentComparisonRow], ConceptSummaryMetrics]:
        """Run per-persona evaluations in parallel and aggregate segment comparisons."""

        async def _eval_one(persona: dict[str, Any]) -> PersonaConceptEvaluation:
            if self.llm.is_demo_mode:
                return self._evaluate_demo_persona(
                    project, persona, concept_title, target_feature, concept_description
                )
            try:
                return await self._evaluate_live_persona(
                    project, persona, concept_title, target_feature, concept_description
                )
            except Exception as exc:
                logger.warning("Concept evaluation failed for %s: %s", persona.get("name"), exc)
                return PersonaConceptEvaluation(
                    persona_id=persona["id"],
                    persona_name=persona["name"],
                    segment_label=persona["segment_label"],
                    technology_familiarity=persona["technology_familiarity"],
                    overall_appeal=5.0,
                    perceived_usefulness=5.0,
                    ease_of_use=5.0,
                    expected_value=5.0,
                    likelihood_to_try=5.0,
                    concerns=[f"Evaluation failed: {exc}"],
                    suggested_improvements=["Retry evaluation"],
                    summary_feedback="Upstream LLM evaluation could not be completed for this persona.",
                    status="failed",
                    is_simulated=True,
                    generation_mode=self.llm.generation_mode,
                    model_used=self.llm.model_used,
                )

        evaluations = list(await asyncio.gather(*(_eval_one(p) for p in personas)))
        segment_rows, summary = self._compute_comparisons(evaluations)
        return evaluations, segment_rows, summary

    async def _evaluate_live_persona(
        self,
        project: dict[str, Any],
        persona: dict[str, Any],
        concept_title: str,
        target_feature: str,
        concept_description: str,
    ) -> PersonaConceptEvaluation:
        system_prompt = (
            "You are roleplaying a specific user persona evaluating a proposed product concept. "
            "Score realistically (1-10) according to your budget, tech comfort, pain points, and "
            "skepticism—do NOT give artificially flattering scores. Return ONLY strict JSON."
        )
        user_prompt = f"""Product: {project['product_name']} ({project['product_category']})
Concept Title: {concept_title}
Target Feature: {target_feature}
Concept Description: {concept_description}

Your Persona:
Name: {persona['name']} ({persona['age']}), Segment: {persona['segment_label']}
Occupation: {persona['occupation']}, Income: {persona['income_range']}
Tech Familiarity: {persona['technology_familiarity']}
Decision Behavior: {persona['decision_making_behavior']}
Pain Points: {'; '.join(persona.get('frustrations_pain_points', []))}
Goals: {'; '.join(persona.get('goals_motivations', []))}

Return JSON:
{{
  "overall_appeal": 7.5,
  "perceived_usefulness": 8.0,
  "ease_of_use": 7.0,
  "expected_value": 6.5,
  "likelihood_to_try": 7.0,
  "concerns": ["...", "..."],
  "suggested_improvements": ["...", "..."],
  "summary_feedback": "3-4 sentences in your persona voice."
}}"""

        result = await self.llm.generate_text(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=0.6,
            json_mode=True,
        )
        if not isinstance(result.parsed_json, dict):
            raise LLMServiceError("Invalid concept evaluation JSON")
        try:
            scored = _LLMConceptScorePayload.model_validate(result.parsed_json)
        except ValidationError as exc:
            raise LLMServiceError("Concept evaluation JSON failed schema validation") from exc

        return PersonaConceptEvaluation(
            persona_id=persona["id"],
            persona_name=persona["name"],
            segment_label=persona["segment_label"],
            technology_familiarity=persona["technology_familiarity"],
            overall_appeal=round(scored.overall_appeal, 1),
            perceived_usefulness=round(scored.perceived_usefulness, 1),
            ease_of_use=round(scored.ease_of_use, 1),
            expected_value=round(scored.expected_value, 1),
            likelihood_to_try=round(scored.likelihood_to_try, 1),
            concerns=scored.concerns,
            suggested_improvements=scored.suggested_improvements,
            summary_feedback=scored.summary_feedback,
            status="completed",
            is_simulated=True,
            generation_mode=result.generation_mode,
            model_used=result.model_used,
        )

    @staticmethod
    def _evaluate_demo_persona(
        project: dict[str, Any],
        persona: dict[str, Any],
        concept_title: str,
        target_feature: str,
        concept_description: str,
    ) -> PersonaConceptEvaluation:
        tech = persona["technology_familiarity"]
        segment = persona["segment_label"]
        seg_lower = segment.lower()
        desc_lower = f"{concept_title} {target_feature} {concept_description}".lower()

        appeal = 6.8
        usefulness = 7.0
        ease = 7.2
        value = 6.5
        try_score = 6.7

        concerns: list[str] = []
        improvements: list[str] = []

        if tech == "Low":
            ease -= 2.1
            try_score -= 1.2
            concerns.append("Setup or feature controls may feel overwhelming without guided defaults")
            improvements.append("Provide a 1-tap simple mode and plain-language onboarding")
        elif tech == "Power User":
            usefulness += 0.9
            ease += 0.8
            appeal += 0.6
            improvements.append("Expose granular customization knobs and export/automation options")

        if any(k in seg_lower for k in ("budget", "student", "occasional")):
            if any(k in desc_lower for k in ("free", "transparent", "save", "budget", "flat")):
                value += 1.4
                appeal += 0.8
            else:
                value -= 1.3
                try_score -= 0.9
                concerns.append("Unclear whether the feature justifies extra fees or a paid tier")
                improvements.append("Show clear cost savings or include core capability in a free tier")

        if any(k in seg_lower for k in ("privacy", "skeptic")):
            appeal -= 0.8
            try_score -= 1.1
            concerns.append("Needs explicit data-usage transparency before trusting automated suggestions")
            improvements.append("Add local preference controls and one-click data opt-out")

        if any(k in seg_lower for k in ("parent", "professional", "health", "optimizer")):
            usefulness += 1.0
            appeal += 0.7
            improvements.append(f"Ensure '{target_feature}' delivers reliable results in under 30 seconds")

        if "personaliz" in desc_lower or "ai" in desc_lower or "recommend" in desc_lower:
            usefulness += 0.6
            concerns.append("Recommendations could feel generic if cold-start calibration is weak")

        if not concerns:
            concerns.append(f"Must prove clear advantage over current {project['product_category'].lower()} habits")
        if len(improvements) < 2:
            improvements.append(f"Clarify how '{target_feature}' prevents '{persona['frustrations_pain_points'][0].lower()}'")

        clamp = lambda v: round(max(1.0, min(10.0, v)), 1)
        appeal_f = clamp(appeal)
        useful_f = clamp(usefulness)
        ease_f = clamp(ease)
        value_f = clamp(value)
        try_f = clamp(try_score)

        summary = (
            f"As a {segment} ({persona['occupation']}), I find '{target_feature}' "
            f"{'promising' if appeal_f >= 7.0 else 'moderately interesting'} for {project['product_name']}. "
            f"Its usefulness scores {useful_f}/10 against my goal to '{persona['goals_motivations'][0].lower()}', "
            f"but my adoption depends on addressing: {concerns[0].lower()}."
        )

        return PersonaConceptEvaluation(
            persona_id=persona["id"],
            persona_name=persona["name"],
            segment_label=segment,
            technology_familiarity=tech,
            overall_appeal=appeal_f,
            perceived_usefulness=useful_f,
            ease_of_use=ease_f,
            expected_value=value_f,
            likelihood_to_try=try_f,
            concerns=concerns[:3],
            suggested_improvements=improvements[:3],
            summary_feedback=summary,
            status="completed",
            is_simulated=True,
            generation_mode="demo",
            model_used="synthetic-demo-simulator",
        )

    @staticmethod
    def _compute_comparisons(
        evaluations: list[PersonaConceptEvaluation],
    ) -> tuple[list[SegmentComparisonRow], ConceptSummaryMetrics]:
        completed = [e for e in evaluations if e.status == "completed"] or evaluations
        n = max(1, len(completed))

        summary = ConceptSummaryMetrics(
            avg_overall_appeal=round(sum(e.overall_appeal for e in completed) / n, 2),
            avg_perceived_usefulness=round(sum(e.perceived_usefulness for e in completed) / n, 2),
            avg_ease_of_use=round(sum(e.ease_of_use for e in completed) / n, 2),
            avg_expected_value=round(sum(e.expected_value for e in completed) / n, 2),
            avg_likelihood_to_try=round(sum(e.likelihood_to_try for e in completed) / n, 2),
        )

        grouped: dict[str, list[PersonaConceptEvaluation]] = defaultdict(list)
        for ev in completed:
            grouped[ev.segment_label].append(ev)

        rows: list[SegmentComparisonRow] = []
        for seg, items in grouped.items():
            cnt = len(items)
            rows.append(
                SegmentComparisonRow(
                    segment_label=seg,
                    persona_count=cnt,
                    avg_overall_appeal=round(sum(i.overall_appeal for i in items) / cnt, 2),
                    avg_perceived_usefulness=round(sum(i.perceived_usefulness for i in items) / cnt, 2),
                    avg_ease_of_use=round(sum(i.ease_of_use for i in items) / cnt, 2),
                    avg_expected_value=round(sum(i.expected_value for i in items) / cnt, 2),
                    avg_likelihood_to_try=round(sum(i.likelihood_to_try for i in items) / cnt, 2),
                    top_concern=items[0].concerns[0] if items[0].concerns else "None recorded",
                )
            )

        rows.sort(key=lambda r: r.avg_overall_appeal, reverse=True)
        return rows, summary
