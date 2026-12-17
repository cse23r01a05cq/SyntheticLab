import type { Persona } from "./persona";

export type SentimentLabel = "positive" | "neutral" | "negative";

export interface InterviewMessage {
  id: string;
  interview_id: string;
  project_id: string;
  role: "researcher" | "persona";
  content: string;
  sentiment_label: SentimentLabel | null;
  sentiment_score: number | null;
  is_simulated: boolean;
  generation_mode: string | null;
  model_used: string | null;
  created_at: string;
}

export interface InterviewSummary {
  id: string;
  project_id: string;
  user_id: string;
  persona_id: string;
  persona_name: string;
  persona_segment: string;
  title: string;
  status: "active" | "completed";
  message_count: number;
  suggested_questions: string[];
  is_simulated: boolean;
  disclaimer: string;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InterviewDetail extends InterviewSummary {
  persona: Persona;
  messages: InterviewMessage[];
}

export interface InterviewTurnResponse {
  interview: InterviewSummary;
  researcher_message: InterviewMessage;
  persona_message: InterviewMessage;
}

export interface InterviewListResponse {
  items: InterviewSummary[];
  total: number;
}
