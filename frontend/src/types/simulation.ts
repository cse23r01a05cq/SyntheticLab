import type { SentimentLabel } from "./interview";

export interface PersonaSimulationAnswer {
  persona_id: string;
  persona_name: string;
  segment_label: string;
  technology_familiarity: string;
  answer: string;
  key_points: string[];
  sentiment_label: SentimentLabel;
  sentiment_score: number;
  status: "completed" | "failed";
  error_detail: string | null;
  is_simulated: boolean;
  generation_mode: string;
  model_used: string;
}

export interface SimulationAggregatedAnalysis {
  common_preferences: string[];
  different_opinions: string[];
  frequent_problems: string[];
  positive_reactions: string[];
  negative_reactions: string[];
  feature_requests: string[];
  potential_objections: string[];
}

export interface SimulationSession {
  id: string;
  project_id: string;
  user_id: string;
  question: string;
  persona_ids: string[];
  responses: PersonaSimulationAnswer[];
  aggregated_analysis: SimulationAggregatedAnalysis;
  is_simulated: boolean;
  disclaimer: string;
  created_at: string;
}

export interface SimulationListResponse {
  items: SimulationSession[];
  total: number;
}
