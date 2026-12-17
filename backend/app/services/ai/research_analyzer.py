"""TF-IDF semantic similarity clustering and AI research analysis engine."""

import logging
import math
import re
from collections import Counter, defaultdict
from typing import Any

from pydantic import BaseModel, Field, ValidationError

from app.schemas.analysis import (
    AnalysisSourceCounts,
    RankedInsightItem,
    SemanticCluster,
    SegmentDifference,
    SentimentBreakdown,
    StructuredAnalysisOutput,
)
from app.services.ai.llm_provider import LLMProvider, LLMServiceError
from app.services.ai.sentiment import analyze_sentiment

logger = logging.getLogger(__name__)

_STOPWORDS = {
    "the", "and", "for", "that", "this", "with", "from", "have", "has", "are", "was", "were",
    "would", "could", "should", "what", "when", "where", "which", "about", "into", "your",
    "their", "they", "them", "been", "being", "than", "then", "just", "only", "very", "more",
    "most", "also", "because", "while", "before", "after", "make", "need", "want", "feel",
    "like", "based", "earlier", "shared", "perspective", "using", "app", "product", "feature",
    "service", "my", "our", "you", "its", "it's", "i'd", "i'm", "can", "will", "not", "but",
}

_TOKEN_RE = re.compile(r"[a-zA-Z]{3,}")


def _tokenize(text: str) -> list[str]:
    return [t.lower() for t in _TOKEN_RE.findall(text) if t.lower() not in _STOPWORDS]


def _cosine_similarity(vec_a: dict[str, float], vec_b: dict[str, float]) -> float:
    if not vec_a or not vec_b:
        return 0.0
    common = set(vec_a.keys()) & set(vec_b.keys())
    if not common:
        return 0.0
    dot = sum(vec_a[k] * vec_b[k] for k in common)
    norm_a = math.sqrt(sum(v * v for v in vec_a.values()))
    norm_b = math.sqrt(sum(v * v for v in vec_b.values()))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def cluster_texts_tfidf(
    records: list[dict[str, Any]],
    similarity_threshold: float = 0.14,
    max_clusters: int = 5,
) -> list[SemanticCluster]:
    """Group response texts using pure-Python TF-IDF vectors and cosine similarity."""
    if not records:
        return []

    tokenized = [_tokenize(r["text"]) for r in records]
    doc_count = len(tokenized)
    df: Counter[str] = Counter()
    for toks in tokenized:
        df.update(set(toks))

    vectors: list[dict[str, float]] = []
    for toks in tokenized:
        if not toks:
            vectors.append({})
            continue
        tf = Counter(toks)
        total = len(toks)
        vec = {
            term: (cnt / total) * (math.log((doc_count + 1) / (df[term] + 1)) + 1.0)
            for term, cnt in tf.items()
        }
        vectors.append(vec)

    clusters: list[dict[str, Any]] = []
    for idx, vec in enumerate(vectors):
        best_cluster = None
        best_sim = 0.0
        for cluster in clusters:
            sim = _cosine_similarity(vec, cluster["centroid"])
            if sim > best_sim:
                best_sim = sim
                best_cluster = cluster

        if best_cluster is not None and best_sim >= similarity_threshold:
            best_cluster["indices"].append(idx)
            # Recompute mean centroid
            merged: Counter[str] = Counter()
            for member_idx in best_cluster["indices"]:
                for term, weight in vectors[member_idx].items():
                    merged[term] += weight
            n_members = len(best_cluster["indices"])
            best_cluster["centroid"] = {k: v / n_members for k, v in merged.items()}
        else:
            clusters.append({"indices": [idx], "centroid": dict(vec)})

    clusters.sort(key=lambda c: len(c["indices"]), reverse=True)

    output: list[SemanticCluster] = []
    for cluster in clusters[:max_clusters]:
        top_terms = sorted(
            cluster["centroid"].items(), key=lambda kv: kv[1], reverse=True
        )[:4]
        keywords = [term for term, _ in top_terms]
        title = (
            " & ".join(w.capitalize() for w in keywords[:2])
            if keywords
            else "General Feedback"
        )
        quotes = [
            records[i]["text"][:180] + ("..." if len(records[i]["text"]) > 180 else "")
            for i in cluster["indices"][:2]
        ]
        output.append(
            SemanticCluster(
                cluster_title=title,
                keywords=keywords,
                response_count=len(cluster["indices"]),
                sample_quotes=quotes,
            )
        )
    return output


class _LLMAnalysisPayload(BaseModel):
    common_pain_points: list[RankedInsightItem] = Field(default_factory=list)
    requested_features: list[RankedInsightItem] = Field(default_factory=list)
    user_expectations: list[str] = Field(default_factory=list)
    recurring_themes: list[RankedInsightItem] = Field(default_factory=list)
    improvement_opportunities: list[str] = Field(default_factory=list)
    executive_summary: str = Field(..., min_length=10, max_length=1500)


class ResearchAnalyzerService:
    """Computes real sentiment metrics, semantic clusters, and structured insights."""

    def __init__(self, llm_provider: LLMProvider | None = None) -> None:
        self.llm = llm_provider or LLMProvider()

    async def analyze(
        self,
        project: dict[str, Any],
        personas: list[dict[str, Any]],
        records: list[dict[str, Any]],
        source_counts: AnalysisSourceCounts,
    ) -> tuple[SentimentBreakdown, StructuredAnalysisOutput, str]:
        """Analyze actual stored responses.

        Each item in `records` has `text`, `segment`, `persona_name`, `sentiment_label`,
        `sentiment_score`, and optional `concerns` / `improvements`.
        """
        sentiment = self._compute_sentiment_breakdown(records)
        clusters = cluster_texts_tfidf(records)
        segment_diffs = self._compute_segment_differences(records)

        if not self.llm.is_demo_mode:
            try:
                llm_out = await self._analyze_with_llm(project, records, sentiment)
                combined = StructuredAnalysisOutput(
                    common_pain_points=llm_out.common_pain_points,
                    requested_features=llm_out.requested_features,
                    user_expectations=llm_out.user_expectations,
                    recurring_themes=llm_out.recurring_themes,
                    segment_differences=segment_diffs,
                    improvement_opportunities=llm_out.improvement_opportunities,
                    semantic_clusters=clusters,
                    executive_summary=llm_out.executive_summary,
                )
                return sentiment, combined, self.llm.generation_mode
            except LLMServiceError as exc:
                logger.warning("Falling back to deterministic NLP analysis: %s", exc)

        det_out = self._analyze_deterministically(
            project=project,
            personas=personas,
            records=records,
            sentiment=sentiment,
            clusters=clusters,
            segment_diffs=segment_diffs,
            source_counts=source_counts,
        )
        return sentiment, det_out, "demo"

    @staticmethod
    def _compute_sentiment_breakdown(records: list[dict[str, Any]]) -> SentimentBreakdown:
        total = len(records)
        if total == 0:
            return SentimentBreakdown()

        pos = neu = neg = 0
        score_sum = 0.0
        for rec in records:
            label = rec.get("sentiment_label")
            score = rec.get("sentiment_score")
            if label is None or score is None:
                label, score = analyze_sentiment(rec["text"])
            if label == "positive":
                pos += 1
            elif label == "negative":
                neg += 1
            else:
                neu += 1
            score_sum += float(score)

        return SentimentBreakdown(
            positive_count=pos,
            neutral_count=neu,
            negative_count=neg,
            positive_pct=round((pos / total) * 100, 1),
            neutral_pct=round((neu / total) * 100, 1),
            negative_pct=round((neg / total) * 100, 1),
            average_score=round(score_sum / total, 3),
        )

    @staticmethod
    def _compute_segment_differences(
        records: list[dict[str, Any]],
    ) -> list[SegmentDifference]:
        grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
        for rec in records:
            grouped[rec.get("segment") or "General"].append(rec)

        diffs: list[SegmentDifference] = []
        for seg, items in grouped.items():
            counts = Counter(
                item.get("sentiment_label") or analyze_sentiment(item["text"])[0]
                for item in items
            )
            dominant = counts.most_common(1)[0][0]
            sample = items[0]["text"]
            takeaway = sample[:160] + ("..." if len(sample) > 160 else "")
            diffs.append(
                SegmentDifference(
                    segment_label=seg,
                    response_count=len(items),
                    dominant_sentiment=dominant,
                    key_takeaway=takeaway,
                )
            )
        diffs.sort(key=lambda d: d.response_count, reverse=True)
        return diffs

    async def _analyze_with_llm(
        self,
        project: dict[str, Any],
        records: list[dict[str, Any]],
        sentiment: SentimentBreakdown,
    ) -> _LLMAnalysisPayload:
        transcript = "\n".join(
            f"[{r.get('segment', 'General')} - {r.get('persona_name', 'Persona')} | {r.get('sentiment_label', 'neutral')}]: {r['text']}"
            for r in records[:40]
        )
        system_prompt = (
            "You are a senior product research analyst. Synthesize ONLY the supplied synthetic "
            "research responses. Never fabricate data or mention unprovided numbers. Return valid JSON."
        )
        user_prompt = f"""Project: {project['project_name']} ({project['product_name']})
Observed Sentiment: {sentiment.positive_count} positive, {sentiment.neutral_count} neutral, {sentiment.negative_count} negative.

Stored Research Responses:
{transcript}

Return JSON:
{{
  "common_pain_points": [{{"label": "...", "mentions": 2, "evidence_segments": ["..."]}}],
  "requested_features": [{{"label": "...", "mentions": 2, "evidence_segments": ["..."]}}],
  "user_expectations": ["..."],
  "recurring_themes": [{{"label": "...", "mentions": 3, "evidence_segments": ["..."]}}],
  "improvement_opportunities": ["..."],
  "executive_summary": "Concise 2-3 sentence summary grounded strictly in the responses above."
}}"""

        result = await self.llm.generate_text(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=0.3,
            json_mode=True,
        )
        if not isinstance(result.parsed_json, dict):
            raise LLMServiceError("Invalid analysis JSON from LLM")
        try:
            return _LLMAnalysisPayload.model_validate(result.parsed_json)
        except ValidationError as exc:
            raise LLMServiceError("Analysis JSON failed schema validation") from exc

    @staticmethod
    def _analyze_deterministically(
        project: dict[str, Any],
        personas: list[dict[str, Any]],
        records: list[dict[str, Any]],
        sentiment: SentimentBreakdown,
        clusters: list[SemanticCluster],
        segment_diffs: list[SegmentDifference],
        source_counts: AnalysisSourceCounts,
    ) -> StructuredAnalysisOutput:
        pain_counter: Counter[str] = Counter()
        pain_segments: dict[str, set[str]] = defaultdict(set)

        feature_counter: Counter[str] = Counter()
        feature_segments: dict[str, set[str]] = defaultdict(set)

        expectations_seen: list[str] = []

        # Extract pain points & feature requests from actual response texts and active personas
        pain_patterns = [
            ("Hidden fees or unexpected pricing", ("fee", "fees", "price", "pricing", "cost", "overpriced", "expensive")),
            ("Onboarding complexity or interface clutter", ("cluttered", "onboarding", "confusing", "steps", "technical")),
            ("Privacy, permissions, or trust concerns", ("privacy", "data", "permissions", "trust", "delete")),
            ("Reliability, delays, or generic output", ("delay", "delays", "reliable", "unreliable", "generic", "calibration")),
            ("Subscription lock-in hesitation", ("subscription", "lock-in", "pay per use", "free tier")),
        ]
        feature_patterns = [
            ("Upfront transparent pricing breakdown", ("transparent", "flat rate", "upfront", "cost savings")),
            ("Guided simple onboarding & clear defaults", ("simple", "onboarding", "guided", "60 seconds", "first minute")),
            ("Granular personalization & user controls", ("control", "opt-in", "customiz", "personaliz", "preferences")),
            ("Reliable status tracking & fast workflow", ("fast", "reliable", "tracking", "30 seconds", "workflow")),
        ]

        for rec in records:
            txt_lower = rec["text"].lower()
            seg = rec.get("segment") or "General"

            for label, keys in pain_patterns:
                if any(k in txt_lower for k in keys):
                    pain_counter[label] += 1
                    pain_segments[label].add(seg)

            for concern in rec.get("concerns", []):
                pain_counter[concern] += 1
                pain_segments[concern].add(seg)

            for label, keys in feature_patterns:
                if any(k in txt_lower for k in keys):
                    feature_counter[label] += 1
                    feature_segments[label].add(seg)

            for imp in rec.get("improvements", []):
                feature_counter[imp] += 1
                feature_segments[imp].add(seg)

        participating_segments = {r.get("segment") for r in records}
        for p in personas:
            if p.get("segment_label") in participating_segments:
                for exp in p.get("product_expectations", []):
                    if exp not in expectations_seen:
                        expectations_seen.append(exp)

        if not expectations_seen:
            expectations_seen = [
                f"Clear value delivery in {project['product_name']} within initial onboarding",
                "Predictable pricing and transparent user controls",
            ]

        common_pains = [
            RankedInsightItem(
                label=label,
                mentions=cnt,
                evidence_segments=sorted(pain_segments[label])[:4],
            )
            for label, cnt in pain_counter.most_common(5)
        ]
        if not common_pains:
            common_pains = [
                RankedInsightItem(
                    label="Value clarity vs. incumbent alternatives",
                    mentions=len(records),
                    evidence_segments=[d.segment_label for d in segment_diffs[:3]],
                )
            ]

        requested_features = [
            RankedInsightItem(
                label=label,
                mentions=cnt,
                evidence_segments=sorted(feature_segments[label])[:4],
            )
            for label, cnt in feature_counter.most_common(5)
        ]
        if not requested_features:
            requested_features = [
                RankedInsightItem(
                    label="Streamlined core workflow with clear value proof",
                    mentions=len(records),
                    evidence_segments=[d.segment_label for d in segment_diffs[:3]],
                )
            ]

        recurring_themes = [
            RankedInsightItem(
                label=c.cluster_title,
                mentions=c.response_count,
                evidence_segments=c.keywords,
            )
            for c in clusters
        ]

        opportunities = [
            f"Address '{common_pains[0].label}' directly in onboarding and pricing pages.",
            f"Prioritize '{requested_features[0].label}' to strengthen adoption among skeptical segments.",
            "Tailor defaults across technology-familiarity tiers so both Low-tech and Power Users succeed.",
        ]

        summary = (
            f"Analyzed {source_counts.total_texts_analyzed} stored synthetic responses for "
            f"{project['product_name']} across {len(segment_diffs)} audience segment(s). "
            f"Sentiment measured {sentiment.positive_pct}% positive, {sentiment.neutral_pct}% neutral, "
            f"and {sentiment.negative_pct}% negative, led by themes around "
            f"'{common_pains[0].label}'."
        )

        return StructuredAnalysisOutput(
            common_pain_points=common_pains,
            requested_features=requested_features,
            user_expectations=expectations_seen[:6],
            recurring_themes=recurring_themes,
            segment_differences=segment_diffs,
            improvement_opportunities=opportunities,
            semantic_clusters=clusters,
            executive_summary=summary,
        )
