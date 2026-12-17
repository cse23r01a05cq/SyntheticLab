"""AI persona response generator maintaining profile fidelity and conversation memory."""

from typing import Any

from app.services.ai.llm_provider import LLMProvider


class PersonaResponderService:
    """Generates in-character interview responses grounded in persona profile and history."""

    def __init__(self, llm_provider: LLMProvider | None = None) -> None:
        self.llm = llm_provider or LLMProvider()

    async def generate_reply(
        self,
        project: dict[str, Any],
        persona: dict[str, Any],
        question: str,
        history: list[dict[str, Any]] | None = None,
    ) -> tuple[str, bool, str, str]:
        """Generate an in-character persona reply.

        Returns `(reply_text, is_simulated, generation_mode, model_used)`.
        """
        prior_messages = history or []

        if self.llm.is_demo_mode:
            reply = self._generate_demo_reply(project, persona, question, prior_messages)
            return reply, True, "demo", "synthetic-demo-simulator"

        system_prompt = self._build_system_prompt(project, persona)
        history_block = self._format_history(prior_messages[-10:])
        user_prompt = (
            f"Previous interview transcript:\n{history_block}\n\n"
            f"Researcher's next question: {question}\n\n"
            "Respond naturally in character (3 to 6 sentences), staying faithful to your "
            "personality, constraints, communication style, and earlier answers."
        )
        result = await self.llm.generate_text(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=0.75,
            json_mode=False,
        )
        return result.content.strip(), True, result.generation_mode, result.model_used

    @staticmethod
    def _build_system_prompt(project: dict[str, Any], persona: dict[str, Any]) -> str:
        return f"""You are roleplaying as a synthetic user research participant for product discovery.
Stay 100% in character. Never mention being an AI or break character.

--- PRODUCT RESEARCH CONTEXT ---
Product: {project['product_name']} ({project['product_category']})
Description: {project['product_description']}
Research Objective: {project['research_objective']}

--- YOUR PERSONA PROFILE ---
Name: {persona['name']}, Age: {persona['age']}
Segment: {persona['segment_label']}
Occupation: {persona['occupation']}
Location: {persona['location']}
Income Range: {persona['income_range']}
Technology Familiarity: {persona['technology_familiarity']}
Lifestyle: {persona['lifestyle']}
Shopping Behavior: {persona['shopping_behavior']}
Decision-Making Behavior: {persona['decision_making_behavior']}
Communication Style: {persona['communication_style']}
Personality Traits: {', '.join(persona.get('personality_traits', []))}
Goals & Motivations: {'; '.join(persona.get('goals_motivations', []))}
Frustrations & Pain Points: {'; '.join(persona.get('frustrations_pain_points', []))}
Product Preferences: {'; '.join(persona.get('product_preferences', []))}
Product Expectations: {'; '.join(persona.get('product_expectations', []))}
"""

    @staticmethod
    def _format_history(history: list[dict[str, Any]]) -> str:
        if not history:
            return "(Start of interview — no prior turns yet.)"
        lines: list[str] = []
        for msg in history:
            speaker = "Researcher" if msg.get("role") == "researcher" else "You"
            lines.append(f"{speaker}: {msg.get('content', '')}")
        return "\n".join(lines)

    @staticmethod
    def _generate_demo_reply(
        project: dict[str, Any],
        persona: dict[str, Any],
        question: str,
        history: list[dict[str, Any]],
    ) -> str:
        q_lower = question.lower()
        name = persona["name"]
        segment = persona["segment_label"]
        product = project["product_name"]
        category = project["product_category"]
        tech = persona["technology_familiarity"]
        pain_1 = persona["frustrations_pain_points"][0]
        goal_1 = persona["goals_motivations"][0]
        pref_1 = persona["product_preferences"][0]
        expect_1 = persona["product_expectations"][0]
        decision = persona["decision_making_behavior"]
        income = persona["income_range"]

        # Check prior persona responses for conversational continuity
        prior_persona_msgs = [m["content"] for m in history if m.get("role") == "persona"]
        continuity_prefix = ""
        if len(prior_persona_msgs) >= 1:
            continuity_prefix = (
                f"Building on what I shared earlier as a {segment.lower()}, "
            )

        if any(k in q_lower for k in ("pay", "price", "cost", "subscription", "fee", "money", "worth")):
            if tech == "Low" or "student" in segment.lower() or "budget" in segment.lower() or "occasional" in segment.lower():
                return (
                    f"{continuity_prefix}I'm quite cautious about paying upfront—with my {income} "
                    f"budget, unexpected fees are an instant dealbreaker. For {product}, I'd only "
                    f"pay per use or after a clear free trial proves it actually avoids '{pain_1.lower()}'. "
                    f"My decision rule is simple: {decision}"
                )
            return (
                f"{continuity_prefix}I would consider paying for {product} if the value is immediate "
                f"and transparent. Given my focus on '{goal_1.lower()}', a predictable flat rate beats "
                f"surprise add-on charges every time, and I'd want '{pref_1.lower()}' included."
            )

        if any(k in q_lower for k in ("problem", "frustrat", "pain", "hate", "annoy", "issue", "struggle")):
            return (
                f"{continuity_prefix}honestly my biggest headache in {category.lower()} apps right now "
                f"is {pain_1.lower()}. In my day-to-day routine ({persona['lifestyle'].lower()}), "
                f"that friction wastes time and erodes trust fast. Any tool like {product} has to fix "
                f"that before asking me to change habits."
            )

        if any(k in q_lower for k in ("concern", "worry", "risk", "trust", "privacy", "stop", "skeptic")):
            if "privacy" in segment.lower() or "skeptic" in segment.lower():
                return (
                    f"{continuity_prefix}my main concern with {product} is data overreach and opaque "
                    f"permissions. I want explicit opt-in controls, transparent pricing, and an easy "
                    f"way to delete my account without friction."
                )
            if tech == "Low":
                return (
                    f"{continuity_prefix}I worry {product} might be too cluttered or technical for quick "
                    f"everyday use. If onboarding takes too many steps or hides human support, I'll drop off."
                )
            return (
                f"{continuity_prefix}my biggest reservation is whether {product} can stay reliable under "
                f"real-world conditions—especially avoiding '{pain_1.lower()}'. Remember, {decision}"
            )

        if any(k in q_lower for k in ("feature", "expect", "want", "need", "missing", "improve")):
            return (
                f"{continuity_prefix}for {product}, I'd expect '{pref_1.lower()}' out of the box, plus "
                f"'{expect_1.lower()}'. Because my technology comfort is {tech}, the interface should "
                f"surface that core workflow in seconds without burying key controls."
            )

        if any(k in q_lower for k in ("try", "switch", "adopt", "start", "convince", "motivate")):
            return (
                f"{continuity_prefix}what would actually get me ({name}, {persona['occupation']}) to "
                f"try {product} is seeing it directly help me '{goal_1.lower()}' within the first minute. "
                f"If onboarding respects my preferences and avoids '{pain_1.lower()}', I'd test it alongside "
                f"my current routine."
            )

        # Default balanced persona-grounded answer
        return (
            f"{continuity_prefix}looking at {product} from my perspective as a {persona['occupation']} "
            f"in {persona['location']}, what stands out is whether it genuinely helps me '{goal_1.lower()}'. "
            f"I value '{pref_1.lower()}', and because my decision process is '{decision.lower()}', "
            f"delivering '{expect_1.lower()}' will determine whether I stick with it."
        )
