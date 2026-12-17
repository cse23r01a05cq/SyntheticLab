"""Deterministic lexicon-based NLP sentiment analyzer for synthetic feedback."""

import re
from typing import Literal

SentimentLabel = Literal["positive", "neutral", "negative"]

_POSITIVE_WORDS = {
    "love": 2.0,
    "great": 1.7,
    "excellent": 2.0,
    "helpful": 1.5,
    "useful": 1.4,
    "intuitive": 1.6,
    "fast": 1.2,
    "clear": 1.2,
    "transparent": 1.6,
    "reliable": 1.5,
    "easy": 1.4,
    "convenient": 1.4,
    "value": 1.2,
    "worth": 1.3,
    "save": 1.0,
    "saved": 1.1,
    "trust": 1.4,
    "confident": 1.3,
    "excited": 1.6,
    "appealing": 1.5,
    "smooth": 1.3,
    "recommend": 1.5,
    "impressed": 1.6,
    "seamless": 1.6,
    "flexible": 1.2,
    "good": 1.2,
    "better": 1.1,
    "definitely": 1.0,
    "likely": 0.9,
}

_NEGATIVE_WORDS = {
    "hate": -2.0,
    "frustrated": -1.8,
    "frustrating": -1.8,
    "annoying": -1.5,
    "hidden": -1.4,
    "expensive": -1.5,
    "overpriced": -1.8,
    "confusing": -1.6,
    "cluttered": -1.5,
    "slow": -1.4,
    "broken": -1.8,
    "unreliable": -1.8,
    "delay": -1.2,
    "delays": -1.3,
    "concern": -1.1,
    "concerned": -1.2,
    "worried": -1.3,
    "skeptical": -1.1,
    "hesitant": -1.1,
    "privacy": -0.7,
    "spam": -1.6,
    "bloated": -1.5,
    "complicated": -1.4,
    "difficult": -1.3,
    "abandon": -1.6,
    "churn": -1.4,
    "disappointed": -1.7,
    "bad": -1.4,
    "worse": -1.5,
    "never": -0.8,
    "refuse": -1.5,
    "risky": -1.4,
    "unclear": -1.3,
    "lock-in": -1.3,
}

_NEGATIONS = {"not", "no", "never", "don't", "doesn't", "didn't", "won't", "wouldn't", "can't", "isn't"}
_TOKEN_RE = re.compile(r"[a-zA-Z']+(?:-[a-zA-Z]+)?")


def analyze_sentiment(text: str) -> tuple[SentimentLabel, float]:
    """Return `(sentiment_label, score)` where score is normalized to [-1.0, 1.0]."""
    tokens = [tok.lower() for tok in _TOKEN_RE.findall(text or "")]
    if not tokens:
        return "neutral", 0.0

    raw_score = 0.0
    hits = 0
    for idx, token in enumerate(tokens):
        weight = _POSITIVE_WORDS.get(token)
        if weight is None:
            weight = _NEGATIVE_WORDS.get(token)
        if weight is None:
            continue

        # Check preceding 2 tokens for negation flips
        window = tokens[max(0, idx - 2) : idx]
        if any(w in _NEGATIONS for w in window):
            weight = -0.85 * weight

        raw_score += weight
        hits += 1

    if hits == 0:
        return "neutral", 0.0

    # Smooth normalization into [-1.0, 1.0]
    normalized = max(-1.0, min(1.0, round(raw_score / (hits + 1.5), 3)))
    if normalized >= 0.15:
        return "positive", normalized
    if normalized <= -0.15:
        return "negative", normalized
    return "neutral", normalized
