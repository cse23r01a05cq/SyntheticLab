export type ProjectStatus = "draft" | "active" | "completed" | "archived";

export interface ProjectCounts {
  personas: number;
  interviews: number;
  simulations: number;
  concept_tests: number;
  analyses: number;
  reports: number;
}

export interface ResearchProject {
  id: string;
  user_id: string;
  project_name: string;
  product_name: string;
  product_description: string;
  product_category: string;
  target_audience: string;
  age_range: string;
  geographic_location: string;
  research_objective: string;
  research_questions: string[];
  target_persona_count: number;
  status: ProjectStatus;
  counts: ProjectCounts;
  created_at: string;
  updated_at: string;
}

export interface ProjectListResponse {
  items: ResearchProject[];
  total: int_or_number;
  page: number;
  page_size: number;
}

type int_or_number = number;

export interface ProjectCreatePayload {
  project_name: string;
  product_name: string;
  product_description: string;
  product_category: string;
  target_audience: string;
  age_range: string;
  geographic_location: string;
  research_objective: string;
  research_questions: string[];
  target_persona_count: number;
}

export interface ProjectUpdatePayload extends Partial<ProjectCreatePayload> {
  status?: ProjectStatus;
}
