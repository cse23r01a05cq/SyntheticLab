"""AI-powered synthetic persona generator with strict schema validation and demo simulation mode."""

import logging
import re
from typing import Any

from pydantic import ValidationError

from app.schemas.persona import GeneratedPersonaData, TechFamiliarity
from app.services.ai.llm_provider import LLMProvider, LLMServiceError

logger = logging.getLogger(__name__)


_ARCHETYPES: list[dict[str, Any]] = [
    {
        "name": "Maya Lin",
        "segment_label": "Budget-Conscious Student",
        "occupation": "Undergraduate Computer Science Student & Part-time Tutor",
        "education": "In-progress Bachelor's Degree",
        "income_range": "$15,000 - $28,000",
        "technology_familiarity": "High",
        "lifestyle": "Balances late-night study sessions, campus clubs, and tight monthly budgeting.",
        "shopping_behavior": "Compares discounts, avoids hidden fees, and shares promo codes with friends.",
        "decision_making_behavior": "Price-first evaluator; abandons checkout immediately if unexpected fees appear.",
        "personality_traits": ["Analytical", "Frugal", "Resourceful", "Direct"],
        "communication_style": "Concise, skeptical of marketing fluff, asks about pricing and perks first.",
        "age_bias": 0.08,
        "city_suffix": "University District",
    },
    {
        "name": "Marcus Vance",
        "segment_label": "Time-Strapped Professional",
        "occupation": "Product Operations Manager",
        "education": "Master of Business Administration",
        "income_range": "$110,000 - $145,000",
        "technology_familiarity": "Power User",
        "lifestyle": "Back-to-back hybrid meetings, frequent travel, values automation and saved time.",
        "shopping_behavior": "Pays for convenience and reliability; subscribes when ROI on time is obvious.",
        "decision_making_behavior": "Speed-oriented; chooses the fastest friction-free option with predictable outcomes.",
        "personality_traits": ["Decisive", "Impatient with friction", "Goal-driven", "Pragmatic"],
        "communication_style": "Fast-paced, outcome-focused, highlights workflow bottlenecks immediately.",
        "age_bias": 0.42,
        "city_suffix": "Downtown Metro",
    },
    {
        "name": "Elena Rostova",
        "segment_label": "Busy Working Parent",
        "occupation": "Pediatric Nurse & Parent of Two",
        "education": "Bachelor of Science in Nursing",
        "income_range": "$75,000 - $98,000",
        "technology_familiarity": "Moderate",
        "lifestyle": "Manages rotating shifts, school pickups, and household logistics under constant time pressure.",
        "shopping_behavior": "Repeats trusted routines, values clear family options, dislikes surprise substitutions.",
        "decision_making_behavior": "Risk-averse planner; prioritizes dependability and clear communication over novelty.",
        "personality_traits": ["Empathetic", "Organized", "Cautious", "Practical"],
        "communication_style": "Warm yet candid, focuses on real-world reliability and family impact.",
        "age_bias": 0.55,
        "city_suffix": "Suburban Hub",
    },
    {
        "name": "Devon Brooks",
        "segment_label": "Health & Quality Purist",
        "occupation": "Physical Therapist & Endurance Runner",
        "education": "Doctor of Physical Therapy",
        "income_range": "$85,000 - $115,000",
        "technology_familiarity": "High",
        "lifestyle": "Tracks nutrition, sleep, and training metrics daily; reads ingredient and privacy policies.",
        "shopping_behavior": "Willing to pay a 15-20% premium for verified quality, transparency, and personalization.",
        "decision_making_behavior": "Research-heavy; checks reviews, ingredient/data sourcing, and long-term value.",
        "personality_traits": ["Disciplined", "Detail-oriented", "Health-conscious", "Inquisitive"],
        "communication_style": "Thoughtful, specific, asks probing questions about transparency and accuracy.",
        "age_bias": 0.35,
        "city_suffix": "Midtown",
    },
    {
        "name": "Arthur Pendelton",
        "segment_label": "Simplicity & Accessibility Seeker",
        "occupation": "High School History Teacher",
        "education": "Master of Education",
        "income_range": "$55,000 - $72,000",
        "technology_familiarity": "Low",
        "lifestyle": "Prefers straightforward routines, dislikes cluttered interfaces and constant notifications.",
        "shopping_behavior": "Sticks with familiar brands unless onboarding is effortless and human support exists.",
        "decision_making_behavior": "Deliberate; drops off if setup takes more than two minutes or uses jargon.",
        "personality_traits": ["Patient", "Methodical", "Skeptical of hype", "Loyal"],
        "communication_style": "Polite, plain-spoken, points out confusing labels and overwhelming screens.",
        "age_bias": 0.88,
        "city_suffix": "Residential Eastside",
    },
    {
        "name": "Priya Nair",
        "segment_label": "Early Adopter & Optimizer",
        "occupation": "Senior UX Designer",
        "education": "Bachelor of Fine Arts in Interaction Design",
        "income_range": "$120,000 - $155,000",
        "technology_familiarity": "Power User",
        "lifestyle": "Tests new productivity and consumer apps weekly; sensitive to craft, speed, and dark patterns.",
        "shopping_behavior": "Adopts early when onboarding feels tailored; churns quickly after deceptive upsells.",
        "decision_making_behavior": "Experience-driven; judges trust by UI clarity, smart defaults, and ethical design.",
        "personality_traits": ["Creative", "Observant", "High-standards", "Expressive"],
        "communication_style": "Articulate, critiques UX flows and micro-interactions constructively.",
        "age_bias": 0.30,
        "city_suffix": "Arts & Tech Quarter",
    },
    {
        "name": "Carlos Mendez",
        "segment_label": "Gig & Freelance Hustler",
        "occupation": "Independent Photographer & Delivery Courier",
        "education": "Associate Degree in Media Arts",
        "income_range": "$38,000 - $54,000",
        "technology_familiarity": "High",
        "lifestyle": "Works irregular hours across the city; relies heavily on mobile-first tools on the move.",
        "shopping_behavior": "Looks for flexible pay-as-you-go options with zero lock-in contracts.",
        "decision_making_behavior": "Situational; decides in seconds on mobile while commuting or between gigs.",
        "personality_traits": ["Adaptable", "Street-smart", "Independent", "Candid"],
        "communication_style": "Casual, vivid, emphasizes mobile usability and unpredictable schedules.",
        "age_bias": 0.24,
        "city_suffix": "Westside",
    },
    {
        "name": "Hannah Lindqvist",
        "segment_label": "Privacy-First Skeptic",
        "occupation": "Compliance & Security Analyst",
        "education": "Master of Science in Cybersecurity",
        "income_range": "$105,000 - $135,000",
        "technology_familiarity": "Power User",
        "lifestyle": "Minimizes digital footprint, reads permissions carefully, uses password managers and aliases.",
        "shopping_behavior": "Rejects products requiring unnecessary personal data or opaque AI personalization.",
        "decision_making_behavior": "Trust-gated; inspects data controls and cancellation flow before trying.",
        "personality_traits": ["Vigilant", "Logical", "Principled", "Reserved"],
        "communication_style": "Measured, pointed, raises data privacy and control objections early.",
        "age_bias": 0.48,
        "city_suffix": "North Harbor",
    },
    {
        "name": "Samir Patel",
        "segment_label": "Social Group Coordinator",
        "occupation": "Account Executive",
        "education": "Bachelor of Science in Marketing",
        "income_range": "$80,000 - $105,000",
        "technology_familiarity": "High",
        "lifestyle": "Frequently coordinates group plans, shared expenses, and team lunches.",
        "shopping_behavior": "Favors apps with seamless sharing, group split features, and referral perks.",
        "decision_making_behavior": "Social-proof driven; adopts products colleagues or group chats recommend.",
        "personality_traits": ["Extroverted", "Collaborative", "Enthusiastic", "Persuasive"],
        "communication_style": "Conversational, story-driven, evaluates social sharing and group workflows.",
        "age_bias": 0.28,
        "city_suffix": "Central Business District",
    },
    {
        "name": "Claire Beaumont",
        "segment_label": "Eco & Ethical Buyer",
        "occupation": "Urban Sustainability Consultant",
        "education": "Master of Environmental Management",
        "income_range": "$70,000 - $92,000",
        "technology_familiarity": "Moderate",
        "lifestyle": "Prioritizes local businesses, low-waste packaging, and transparent labor practices.",
        "shopping_behavior": "Avoids ultra-discounted options if sustainability or local fairness feels compromised.",
        "decision_making_behavior": "Values-aligned; rewards brands that prove measurable ethical standards.",
        "personality_traits": ["Conscientious", "Reflective", "Idealistic", "Curious"],
        "communication_style": "Nuanced, values-centric, asks how the product treats local partners.",
        "age_bias": 0.40,
        "city_suffix": "Greenwich Village",
    },
    {
        "name": "Trevor Wallace",
        "segment_label": "Occasional Pragmatic User",
        "occupation": "Civil Engineering Technician",
        "education": "Technical Diploma",
        "income_range": "$60,000 - $78,000",
        "technology_familiarity": "Moderate",
        "lifestyle": "Uses digital tools strictly when needed; prefers predictable, low-maintenance apps.",
        "shopping_behavior": "Never pays monthly subscriptions for occasional usage; expects guest checkout.",
        "decision_making_behavior": "Utility-driven; wants immediate value without account bloat.",
        "personality_traits": ["Grounded", "Blunt", "No-nonsense", "Steady"],
        "communication_style": "Short, practical, pushes back on forced signups or upsells.",
        "age_bias": 0.65,
        "city_suffix": "South Metro",
    },
    {
        "name": "Nadia Al-Mansoor",
        "segment_label": "Power Customizer",
        "occupation": "Data Analytics Team Lead",
        "education": "Master of Science in Statistics",
        "income_range": "$130,000 - $165,000",
        "technology_familiarity": "Power User",
        "lifestyle": "Automates recurring tasks, customizes preferences deeply, expects smart recommendations.",
        "shopping_behavior": "Expects AI features to learn fast without making wrong assumptions.",
        "decision_making_behavior": "Evidence-based; compares accuracy, latency, and control knobs.",
        "personality_traits": ["Precise", "Curious", "Systematic", "Demanding"],
        "communication_style": "Structured, quantitative, evaluates AI relevance and edge-case accuracy.",
        "age_bias": 0.50,
        "city_suffix": "Tech Corridor",
    },
]


def _parse_age_bounds(age_range: str) -> tuple[int, int]:
    numbers = [int(n) for n in re.findall(r"\d+", age_range or "")]
    if len(numbers) >= 2:
        low, high = min(numbers[0], numbers[1]), max(numbers[0], numbers[1])
        return max(18, low), min(85, max(low + 2, high))
    if len(numbers) == 1:
        val = max(18, min(80, numbers[0]))
        return val, min(85, val + 15)
    return 21, 55


def _build_demo_persona(
    project: dict[str, Any],
    archetype: dict[str, Any],
    index: int,
    focus_segment: str | None = None,
) -> GeneratedPersonaData:
    low_age, high_age = _parse_age_bounds(project.get("age_range", "21-50"))
    age = int(round(low_age + (high_age - low_age) * archetype["age_bias"]))
    age = max(18, min(85, age))

    product_name = project["product_name"]
    category = project["product_category"]
    geo = project["geographic_location"]
    segment = focus_segment.strip() if focus_segment and focus_segment.strip() else archetype["segment_label"]

    tech: TechFamiliarity = archetype["technology_familiarity"]
    city = f"{geo} ({archetype['city_suffix']})"

    goals = [
        f"Evaluate whether {product_name} reliably solves everyday {category.lower()} friction",
        f"Save time or money without sacrificing quality when using {category.lower()} solutions",
        f"Maintain predictable outcomes aligned with {segment.lower()} priorities",
    ]
    pain_points = [
        f"Hidden fees, unexpected delays, or unclear pricing in existing {category.lower()} apps",
        f"Generic recommendations that ignore {segment.lower()} constraints",
        "Cluttered onboarding and excessive push notifications",
    ]
    preferences = [
        f"Transparent upfront cost breakdown in {product_name}",
        "Fast, low-friction core workflow with clear status updates",
        f"Controls tailored to {tech.lower()} technology comfort",
    ]
    expectations = [
        f"{product_name} should deliver clear value in the first 60 seconds of use",
        "Honest communication when issues occur and responsive support",
        "Respect for user preferences without aggressive dark-pattern upsells",
    ]

    if index % 2 == 1:
        pain_points.append("Difficulty comparing alternatives side by side before committing")
        expectations.append("Flexible opt-in rather than mandatory recurring subscription")

    return GeneratedPersonaData(
        name=archetype["name"],
        age=age,
        occupation=archetype["occupation"],
        location=city,
        education=archetype["education"],
        income_range=archetype["income_range"],
        lifestyle=archetype["lifestyle"],
        technology_familiarity=tech,
        shopping_behavior=archetype["shopping_behavior"],
        goals_motivations=goals,
        frustrations_pain_points=pain_points,
        product_preferences=preferences,
        decision_making_behavior=archetype["decision_making_behavior"],
        personality_traits=archetype["personality_traits"],
        communication_style=archetype["communication_style"],
        product_expectations=expectations,
        segment_label=segment,
    )


class PersonaGeneratorService:
    """Generates diverse, structured synthetic personas using an LLM or explicit Demo Mode."""

    def __init__(self, llm_provider: LLMProvider | None = None) -> None:
        self.llm = llm_provider or LLMProvider()

    async def generate_personas(
        self,
        project: dict[str, Any],
        count: int,
        focus_segments: list[str] | None = None,
        existing_names: set[str] | None = None,
    ) -> tuple[list[GeneratedPersonaData], bool, str, str]:
        """Generate `count` distinct synthetic personas.

        Returns `(personas, is_simulated, generation_mode, model_used)`.
        """
        taken_names = {n.lower() for n in (existing_names or set())}
        segments = [s.strip() for s in (focus_segments or []) if s and s.strip()]

        if self.llm.is_demo_mode:
            personas = self._generate_demo_batch(project, count, segments, taken_names)
            return personas, True, "demo", "synthetic-demo-simulator"

        system_prompt = (
            "You are an expert UX researcher designing realistic, deeply differentiated "
            "synthetic user personas for exploratory product research. Never produce near-clones: "
            "every persona must differ meaningfully in occupation, income, technology familiarity "
            "(Low, Moderate, High, Power User), decision-making style, frustrations, and voice. "
            "Return ONLY valid JSON matching the requested schema."
        )

        segment_hint = (
            f"Prioritize coverage across these segments: {', '.join(segments)}."
            if segments
            else "Ensure broad diversity across socioeconomic, behavioral, and tech-comfort dimensions."
        )
        avoid_hint = (
            f"Do NOT reuse any of these existing names: {', '.join(sorted(taken_names))}."
            if taken_names
            else ""
        )

        user_prompt = f"""Generate exactly {count} distinct synthetic user personas for the following product research project:

Project Name: {project['project_name']}
Product Name: {project['product_name']}
Product Category: {project['product_category']}
Product Description: {project['product_description']}
Target Audience: {project['target_audience']}
Age Range: {project['age_range']}
Geographic Location: {project['geographic_location']}
Research Objective: {project['research_objective']}

{segment_hint}
{avoid_hint}

Respond with JSON object:
{{
  "personas": [
    {{
      "name": "Full Name",
      "age": 28,
      "occupation": "Specific role",
      "location": "City, Region",
      "education": "Degree or background",
      "income_range": "$XX,000 - $XX,000",
      "lifestyle": "Concise lifestyle description",
      "technology_familiarity": "Low" | "Moderate" | "High" | "Power User",
      "shopping_behavior": "How they evaluate and buy",
      "goals_motivations": ["...", "..."],
      "frustrations_pain_points": ["...", "..."],
      "product_preferences": ["...", "..."],
      "decision_making_behavior": "How they make adoption/purchase decisions",
      "personality_traits": ["...", "...", "..."],
      "communication_style": "Tone and conversational tendencies",
      "product_expectations": ["...", "..."],
      "segment_label": "Short segment tag (e.g. Budget Student, Busy Parent)"
    }}
  ]
}}"""

        result = await self.llm.generate_text(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=0.8,
            json_mode=True,
        )
        raw_payload = result.parsed_json
        if not isinstance(raw_payload, dict) or not isinstance(raw_payload.get("personas"), list):
            raise LLMServiceError("LLM response missing 'personas' array", status_code=502)

        validated: list[GeneratedPersonaData] = []
        for item in raw_payload["personas"][:count]:
            try:
                persona = GeneratedPersonaData.model_validate(item)
            except ValidationError as exc:
                logger.warning("Invalid persona item from LLM: %s", exc)
                raise LLMServiceError(
                    "LLM returned a persona failing schema validation", status_code=502
                ) from exc
            validated.append(persona)

        if not validated:
            raise LLMServiceError("LLM returned zero valid personas", status_code=502)

        return validated, True, result.generation_mode, result.model_used

    def _generate_demo_batch(
        self,
        project: dict[str, Any],
        count: int,
        segments: list[str],
        taken_names: set[str],
    ) -> list[GeneratedPersonaData]:
        available = [a for a in _ARCHETYPES if a["name"].lower() not in taken_names]
        if len(available) < count:
            available = list(_ARCHETYPES)

        personas: list[GeneratedPersonaData] = []
        for idx in range(count):
            archetype = dict(available[idx % len(available)])
            if archetype["name"].lower() in taken_names:
                archetype["name"] = f"{archetype['name']} ({idx + 1})"
            taken_names.add(archetype["name"].lower())
            focus_seg = segments[idx % len(segments)] if segments else None
            personas.append(_build_demo_persona(project, archetype, idx, focus_seg))
        return personas
