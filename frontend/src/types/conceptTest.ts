export interface PersonaConceptEvaluation {
  persona_id: string;
  persona_name: string;
  segment_label: string;
  technology_familiarity: string;
  overall_appeal: number;
  perceived_usefulness: number;
  ease_of_use: number;
  expected_value: number;
  likelihood_to_try: number;
  concerns: string[];
  suggested_improvements: string[];
  summary_feedback: string;
  status: "completed" | "failed";
  is_simulated: boolean;
  generation_mode: string;
  model_used: string;
}

export interface SegmentComparisonRow {
  segment_label: string;
  persona_count: number;
  avg_overall_appeal: number;
  avg_perceived_usefulness: number;
  avg_ease_of_use: number;
  avg_expected_value: number;
  avg_likelihood_to_try: number;
  top_concern: string;
}

export interface ConceptSummaryMetrics {
  avg_overall_appeal: number;
  avg_perceived_usefulness: number;
  avg_ease_of_use: number;
  avg_expected_value: number;
  avg_likelihood_to_try: number;
}

export interface ConceptTest {
  id: string;
  project_id: string;
  user_id: string;
  concept_title: string;
  target_feature: string;
  concept_description: string;
  persona_ids: string[];
  evaluations: PersonaConceptEvaluation[];
  segment_comparison: SegmentComparisonRow[];
  summary_metrics: ConceptSummaryMetrics;
  is_simulated: boolean;
  disclaimer: string;
  created_at: string;
}

export interface ConceptTestListResponse {
  items: ConceptTest[];
  total: number;
}

export interface ConceptTestCreatePayload {
  concept_title: string;
  target_feature: string;
  concept_description: string;
  persona_ids: string[];
}
