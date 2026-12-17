export interface AnalyticsKPIs {
  total_projects: number;
  total_personas: number;
  total_interviews: number;
  total_simulations: number;
  total_concept_tests: number;
  total_analyzed_responses: number;
}

export interface SentimentChartItem {
  name: string;
  count: number;
}

export interface FrequencyChartItem {
  label: string;
  count: number;
}

export interface PersonaComparisonItem {
  segment_label: string;
  persona_count: number;
  avg_age: number;
  avg_concept_appeal: number | null;
}

export interface ActivityTimelineItem {
  date: string;
  interviews: number;
  simulations: number;
  concept_tests: number;
  total_events: number;
}

export interface AnalyticsOverview {
  project_id: string | null;
  has_data: boolean;
  kpis: AnalyticsKPIs;
  sentiment_distribution: SentimentChartItem[];
  common_pain_points: FrequencyChartItem[];
  popular_feature_requests: FrequencyChartItem[];
  persona_comparison: PersonaComparisonItem[];
  research_activity: ActivityTimelineItem[];
  disclaimer: string;
}
