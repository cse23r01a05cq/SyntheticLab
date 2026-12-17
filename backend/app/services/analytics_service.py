"""Real-data analytics computation service backed exclusively by MongoDB collections."""

from collections import Counter, defaultdict
from datetime import datetime
from typing import Any

from pymongo.asynchronous.database import AsyncDatabase

from app.schemas.analytics import (
    ActivityTimelineItem,
    AnalyticsKPIs,
    AnalyticsOverviewResponse,
    FrequencyChartItem,
    PersonaComparisonItem,
    SentimentChartItem,
)
from app.services.ai.llm_provider import AI_SIMULATION_DISCLAIMER
from app.services.ai.sentiment import analyze_sentiment
from app.services.project_service import ensure_project_ownership


def _date_key(dt: Any) -> str:
    if isinstance(dt, datetime):
        return dt.strftime("%Y-%m-%d")
    if isinstance(dt, str) and len(dt) >= 10:
        return dt[:10]
    return "unknown"


async def compute_analytics_overview(
    db: AsyncDatabase[dict[str, Any]],
    user_id: str,
    project_id: str | None = None,
) -> AnalyticsOverviewResponse:
    """Compute real analytics metrics across all stored research collections."""
    if project_id:
        await ensure_project_ownership(db, project_id, user_id)

    base_filter: dict[str, Any] = {"user_id": user_id}
    if project_id:
        base_filter["project_id"] = project_id

    project_filter: dict[str, Any] = {"user_id": user_id}
    if project_id:
        from app.models.serializers import parse_object_id

        project_filter["_id"] = parse_object_id(project_id, field_name="project_id")

    total_projects = await db["research_projects"].count_documents(project_filter)
    total_personas = await db["personas"].count_documents(base_filter)
    total_interviews = await db["interviews"].count_documents(base_filter)
    total_simulations = await db["simulation_sessions"].count_documents(base_filter)
    total_concept_tests = await db["concept_tests"].count_documents(base_filter)

    sentiment_counts: Counter[str] = Counter()
    pain_counter: Counter[str] = Counter()
    feature_counter: Counter[str] = Counter()
    activity_by_day: dict[str, dict[str, int]] = defaultdict(
        lambda: {"interviews": 0, "simulations": 0, "concept_tests": 0}
    )

    analyzed_responses = 0

    # 1. Interview messages (persona replies)
    async for msg in db["interview_messages"].find({**base_filter, "role": "persona"}):
        label = msg.get("sentiment_label") or analyze_sentiment(msg.get("content", ""))[0]
        sentiment_counts[label] += 1
        analyzed_responses += 1

    async for interview in db["interviews"].find(base_filter, {"created_at": 1}):
        day = _date_key(interview.get("created_at"))
        activity_by_day[day]["interviews"] += 1

    # 2. Multi-agent simulations
    async for sim in db["simulation_sessions"].find(base_filter):
        day = _date_key(sim.get("created_at"))
        activity_by_day[day]["simulations"] += 1

        for resp in sim.get("responses", []):
            if resp.get("status") != "completed":
                continue
            label = resp.get("sentiment_label") or analyze_sentiment(resp.get("answer", ""))[0]
            sentiment_counts[label] += 1
            analyzed_responses += 1

        agg = sim.get("aggregated_analysis") or {}
        for prob in agg.get("frequent_problems", []):
            pain_counter[prob] += 1
        for req in agg.get("feature_requests", []):
            feature_counter[req] += 1

    # 3. Concept tests
    segment_appeals: dict[str, list[float]] = defaultdict(list)
    async for ct in db["concept_tests"].find(base_filter):
        day = _date_key(ct.get("created_at"))
        activity_by_day[day]["concept_tests"] += 1

        for ev in ct.get("evaluations", []):
            if ev.get("status") != "completed":
                continue
            label = analyze_sentiment(ev.get("summary_feedback", ""))[0]
            sentiment_counts[label] += 1
            analyzed_responses += 1
            seg = ev.get("segment_label") or "General"
            segment_appeals[seg].append(float(ev.get("overall_appeal", 0)))
            for concern in ev.get("concerns", []):
                pain_counter[concern] += 1
            for imp in ev.get("suggested_improvements", []):
                feature_counter[imp] += 1

    # 4. Saved Research Analyses (enrich top pains/features from NLP synthesis runs)
    async for analysis in db["research_analyses"].find(base_filter):
        for p in analysis.get("common_pain_points", []):
            if p.get("label"):
                pain_counter[p["label"]] += int(p.get("mentions", 1))
        for f in analysis.get("requested_features", []):
            if f.get("label"):
                feature_counter[f["label"]] += int(f.get("mentions", 1))

    # 5. Persona segment comparison (always grounded in stored personas)
    segment_ages: dict[str, list[int]] = defaultdict(list)
    async for persona in db["personas"].find(base_filter, {"segment_label": 1, "age": 1}):
        seg = persona.get("segment_label") or "General"
        segment_ages[seg].append(int(persona.get("age", 30)))

    persona_comparison: list[PersonaComparisonItem] = []
    for seg, ages in segment_ages.items():
        appeals = segment_appeals.get(seg, [])
        avg_appeal = round(sum(appeals) / len(appeals), 2) if appeals else None
        persona_comparison.append(
            PersonaComparisonItem(
                segment_label=seg,
                persona_count=len(ages),
                avg_age=round(sum(ages) / len(ages), 1),
                avg_concept_appeal=avg_appeal,
            )
        )
    persona_comparison.sort(key=lambda r: r.persona_count, reverse=True)

    sentiment_distribution = (
        [
            SentimentChartItem(name="Positive", count=sentiment_counts.get("positive", 0)),
            SentimentChartItem(name="Neutral", count=sentiment_counts.get("neutral", 0)),
            SentimentChartItem(name="Negative", count=sentiment_counts.get("negative", 0)),
        ]
        if analyzed_responses > 0
        else []
    )

    research_activity: list[ActivityTimelineItem] = []
    for day in sorted(d for d in activity_by_day.keys() if d != "unknown"):
        counts = activity_by_day[day]
        total_events = counts["interviews"] + counts["simulations"] + counts["concept_tests"]
        research_activity.append(
            ActivityTimelineItem(
                date=day,
                interviews=counts["interviews"],
                simulations=counts["simulations"],
                concept_tests=counts["concept_tests"],
                total_events=total_events,
            )
        )

    has_data = any(
        [
            total_projects > 0,
            total_personas > 0,
            total_interviews > 0,
            total_simulations > 0,
            total_concept_tests > 0,
        ]
    )

    return AnalyticsOverviewResponse(
        project_id=project_id,
        has_data=has_data,
        kpis=AnalyticsKPIs(
            total_projects=total_projects,
            total_personas=total_personas,
            total_interviews=total_interviews,
            total_simulations=total_simulations,
            total_concept_tests=total_concept_tests,
            total_analyzed_responses=analyzed_responses,
        ),
        sentiment_distribution=sentiment_distribution,
        common_pain_points=[
            FrequencyChartItem(label=k, count=v) for k, v in pain_counter.most_common(6)
        ],
        popular_feature_requests=[
            FrequencyChartItem(label=k, count=v) for k, v in feature_counter.most_common(6)
        ],
        persona_comparison=persona_comparison,
        research_activity=research_activity,
        disclaimer=AI_SIMULATION_DISCLAIMER,
    )
