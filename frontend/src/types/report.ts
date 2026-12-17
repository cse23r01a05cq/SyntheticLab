export interface ReportPersonaSummary {
  name: string;
  age: number;
  segment_label: string;
  occupation: string;
  technology_familiarity: string;
  goals: string[];
  pain_points: string[];
}

export interface ReportResponseItem {
  source: string;
  persona_name: string;
  segment_label: string;
  question: string;
  answer: string;
  sentiment: string;
}

export interface ReportSegmentRow {
  segment_label: string;
  response_count: number;
  dominant_sentiment: string;
  key_takeaway: string;
}

export interface ReportSnapshot {
  project_overview: Record<string, string>;
  research_objective: string;
  target_audience: Record<string, string>;
  persona_descriptions: ReportPersonaSummary[];
  interview_questions: string[];
  persona_responses: ReportResponseItem[];
  sentiment_analysis: Record<string, number>;
  common_pain_points: string[];
  feature_preferences: string[];
  audience_segment_comparison: ReportSegmentRow[];
  product_improvement_suggestions: string[];
  key_findings: string[];
  limitations_of_synthetic_research: string[];
}

export interface ResearchReport {
  id: string;
  project_id: string;
  user_id: string;
  title: string;
  analysis_id: string | null;
  report_snapshot: ReportSnapshot;
  is_simulated: boolean;
  disclaimer: string;
  created_at: string;
}

export interface ResearchReportListResponse {
  items: ResearchReport[];
  total: number;
}
