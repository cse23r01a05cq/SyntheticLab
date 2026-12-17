"""Asynchronous multi-agent simulation orchestrator and cross-persona synthesizer."""

import asyncio
import logging
import re
from collections import Counter
from typing import Any

from pydantic import ValidationError

from app.schemas.simulation import PersonaSimulationAnswer, SimulationAggregatedAnalysis
from app.services.ai.llm_provider import LLMProvider, LLMServiceError
from app.services.ai.persona_responder import PersonaResponderService
from app.services.ai.sentiment import analyze_sentiment

logger = logging.getLogger(__name__)


def _extract_key_points(answer: str, persona: dict[str, Any]) -> list[str]:
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", answer.strip()) if s.strip()]
    points = sentences[:2]
    if not points and persona.get("product_preferences"):
        points = [persona["product_preferences"][0]]
    return points


class MultiAgentSimulatorService:
    """Runs independent async persona simulations and synthesizes cross-segment patterns."""

    def __init__(
        self,
        llm_provider: LLMProvider | None = None,
        responder: PersonaResponderService | None = None,
    ) -> None:
        self.llm = llm_provider or LLMProvider()
        self.responder = responder or PersonaResponderService(llm_provider=self.llm)

    async def run_simulation(
        self,
        project: dict[str, Any],
        personas: list[dict[str, Any]],
        question: str,
    ) -> tuple[list[PersonaSimulationAnswer], SimulationAggregatedAnalysis]:
        """Run independent per-persona generations concurrently and aggregate findings."""

        async def _run_single(persona: dict[str, Any]) -> PersonaSimulationAnswer:
            try:
                reply, is_sim, mode, model = await self.responder.generate_reply(
                    project=project,
                    persona=persona,
                    question=question,
                    history=[],
                )
                sent_label, sent_score = analyze_sentiment(reply)
                return PersonaSimulationAnswer(
                    persona_id=persona["id"],
                    persona_name=persona["name"],
                    segment_label=persona["segment_label"],
                    technology_familiarity=persona["technology_familiarity"],
                    answer=reply,
                    key_points=_extract_key_points(reply, persona),
                    sentiment_label=sent_label,
                    sentiment_score=sent_score,
                    status="completed",
                    is_simulated=is_sim,
                    generation_mode=mode,
                    model_used=model,
                )
            except Exception as exc:
                logger.warning(
                    "Persona simulation failed for persona %s (%s): %s",
                    persona.get("id"),
                    persona.get("name"),
                    exc,
                )
                return PersonaSimulationAnswer(
                    persona_id=persona["id"],
                    persona_name=persona["name"],
                    segment_label=persona["segment_label"],
                    technology_familiarity=persona["technology_familiarity"],
                    answer="Response unavailable due to an upstream simulation error.",
                    key_points=[],
                    sentiment_label="neutral",
                    sentiment_score=0.0,
                    status="failed",
                    error_detail=str(exc),
                    is_simulated=True,
                    generation_mode=self.llm.generation_mode,
                    model_used=self.llm.model_used,
                )

        responses = list(await asyncio.gather(*(_run_single(p) for p in personas)))
        aggregated = await self._aggregate_responses(project, question, personas, responses)
        return responses, aggregated

    async def _aggregate_responses(
        self,
        project: dict[str, Any],
        question: str,
        personas: list[dict[str, Any]],
        responses: list[PersonaSimulationAnswer],
    ) -> SimulationAggregatedAnalysis:
        completed = [r for r in responses if r.status == "completed"]
        if not completed:
            return SimulationAggregatedAnalysis(
                potential_objections=["No completed persona responses were generated."]
            )

        if not self.llm.is_demo_mode:
            try:
                return await self._aggregate_with_llm(project, question, completed)
            except LLMServiceError as exc:
                logger.warning("Falling back to deterministic synthesis after LLM error: %s", exc)

        return self._aggregate_deterministically(personas, completed)

    async def _aggregate_with_llm(
        self,
        project: dict[str, Any],
        question: str,
        completed: list[PersonaSimulationAnswer],
    ) -> SimulationAggregatedAnalysis:
        transcript = "\n\n".join(
            f"- {r.persona_name} ({r.segment_label}, sentiment={r.sentiment_label}): {r.answer}"
            for r in completed
        )
        system_prompt = (
            "You are a senior UX research synthesizer. Analyze ONLY the supplied persona "
            "responses—do not invent facts. Return strict JSON matching the requested schema."
        )
        user_prompt = f"""Product: {project['product_name']} ({project['product_category']})
Question Asked: {question}

Simulated Persona Responses:
{transcript}

Return JSON with keys (each an array of 2-5 concise strings):
{{
  "common_preferences": ["..."],
  "different_opinions": ["..."],
  "frequent_problems": ["..."],
  "positive_reactions": ["..."],
  "negative_reactions": ["..."],
  "feature_requests": ["..."],
  "potential_objections": ["..."]
}}"""

        result = await self.llm.generate_text(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=0.3,
            json_mode=True,
        )
        if not isinstance(result.parsed_json, dict):
            raise LLMServiceError("Invalid aggregation JSON from LLM")
        try:
            return SimulationAggregatedAnalysis.model_validate(result.parsed_json)
        except ValidationError as exc:
            raise LLMServiceError("Aggregation JSON failed schema validation") from exc

    @staticmethod
    def _aggregate_deterministically(
        personas: list[dict[str, Any]],
        completed: list[PersonaSimulationAnswer],
    ) -> SimulationAggregatedAnalysis:
        persona_map = {p["id"]: p for p in personas}
        pref_counter: Counter[str] = Counter()
        problem_counter: Counter[str] = Counter()
        expectation_counter: Counter[str] = Counter()

        positive_reactions: list[str] = []
        negative_reactions: list[str] = []
        different_opinions: list[str] = []
        potential_objections: list[str] = []

        for resp in completed:
            p = persona_map.get(resp.persona_id, {})
            for pref in p.get("product_preferences", []):
                pref_counter[pref] += 1
            for prob in p.get("frustrations_pain_points", []):
                problem_counter[prob] += 1
            for exp in p.get("product_expectations", []):
                expectation_counter[exp] += 1

            snippet = resp.key_points[0] if resp.key_points else resp.answer[:160]
            if resp.sentiment_label == "positive":
                positive_reactions.append(f"{resp.persona_name} ({resp.segment_label}): {snippet}")
            elif resp.sentiment_label == "negative":
                negative_reactions.append(f"{resp.persona_name} ({resp.segment_label}): {snippet}")
            else:
                different_opinions.append(
                    f"{resp.segment_label} ({resp.persona_name}) balances value vs. constraints: {snippet}"
                )

            lower_ans = resp.answer.lower()
            if any(
                w in lower_ans
                for w in ("fee", "privacy", "concern", "worry", "cluttered", "dealbreaker", "drop off")
            ):
                potential_objections.append(
                    f"{resp.segment_label} ({resp.persona_name}): {snippet}"
                )

        if not positive_reactions:
            positive_reactions.append(
                "Participants expressed conditional interest when core value and pricing clarity are proven early."
            )
        if not negative_reactions:
            negative_reactions.append(
                "Participants pushed back against hidden fees, onboarding friction, or unclear trust signals."
            )
        if len(completed) >= 2 and not different_opinions:
            first, last = completed[0], completed[-1]
            different_opinions.append(
                f"{first.segment_label} emphasized '{first.key_points[0] if first.key_points else first.answer[:80]}' "
                f"whereas {last.segment_label} prioritized '{last.key_points[0] if last.key_points else last.answer[:80]}'."
            )
        if not potential_objections:
            potential_objections.append(
                "Unclear differentiation vs. incumbent alternatives or surprise recurring fees."
            )

        return SimulationAggregatedAnalysis(
            common_preferences=[item for item, _ in pref_counter.most_common(4)],
            different_opinions=different_opinions[:5],
            frequent_problems=[item for item, _ in problem_counter.most_common(4)],
            positive_reactions=positive_reactions[:4],
            negative_reactions=negative_reactions[:4],
            feature_requests=[item for item, _ in expectation_counter.most_common(4)],
            potential_objections=potential_objections[:4],
        )
