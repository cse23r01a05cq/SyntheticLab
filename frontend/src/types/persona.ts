export type TechFamiliarity = "Low" | "Moderate" | "High" | "Power User";

export interface Persona {
  id: string;
  project_id: string;
  user_id: string;
  name: string;
  age: number;
  occupation: string;
  location: string;
  education: string;
  income_range: string;
  lifestyle: string;
  technology_familiarity: TechFamiliarity;
  shopping_behavior: string;
  goals_motivations: string[];
  frustrations_pain_points: string[];
  product_preferences: string[];
  decision_making_behavior: string;
  personality_traits: string[];
  communication_style: string;
  product_expectations: string[];
  segment_label: string;
  is_simulated: boolean;
  generation_mode: string;
  model_used: string;
  disclaimer: string;
  created_at: string;
  updated_at: string;
}

export interface PersonaListResponse {
  items: Persona[];
  total: number;
}

export interface PersonaGeneratePayload {
  count?: number;
  focus_segments?: string[];
  replace_existing?: boolean;
}

export type PersonaUpdatePayload = Partial<
  Omit<
    Persona,
    "id" | "project_id" | "user_id" | "is_simulated" | "generation_mode" | "model_used" | "disclaimer" | "created_at" | "updated_at"
  >
>;
