export interface HealthResponse {
  status: string;
  app_name: string;
  version: string;
  environment: string;
  ai_mode: string;
  is_demo_ai_mode: boolean;
  database_connected: boolean;
  timestamp: string;
}

export interface SystemInfoResponse {
  app_name: string;
  version: string;
  llm_provider: string;
  llm_model: string;
  is_demo_ai_mode: boolean;
  database_connected: boolean;
  ai_disclaimer: string;
}
