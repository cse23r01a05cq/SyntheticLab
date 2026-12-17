export interface AnalysisSourceCounts {
  personas: number;
  interview_responses: number;
  simulation_responses: number;
  concept_evaluations: number;
  total_texts_analyzed: number;
}

export interface SentimentBreakdown {
  positive_count: number;
  neutral_count: number;
  negative_count: number;
  positive_pct: number;
  neutral_pct: number;
  negative_pct: number;
  average_score: number;
}

export interface RankedInsightItem {
  label: string;
  mentions: number;
  evidence_segments: string[];
}

export interface SemanticCluster {
  cluster_title: string;
  keywords: string[];
  response_count: number;
  sample_quotes: string[];
}

export interface SegmentDifference {
  segment_label: string;
  response_count: number;
  dominant_sentiment: string;
  key_takeaway: string;
}

export interface ResearchAnalysis {
  id: string;
  project_id: string;
  user_id: string;
  source_counts: AnalysisSourceCounts;
  sentiment_breakdown: SentimentBreakdown;
  common_pain_points: RankedInsightItem[];
  requested_features: RankedInsightItem[];
  user_expectations: string[];
  recurring_themes: RankedInsightItem[];
  segment_differences: SegmentDifference[];
  improvement_opportunities: string[];
  semantic_clusters: SemanticCluster[];
  executive_summary: string;
  is_simulated: boolean;
  generation_mode: string;
  disclaimer: string;
  created_at: string;
}

export interface ResearchAnalysisListResponse {
  items: ResearchAnalysis[];
  total: number;
}
