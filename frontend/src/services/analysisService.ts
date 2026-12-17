import { apiRequest } from "./api";
import type { ResearchAnalysis, ResearchAnalysisListResponse } from "../types/analysis";

export const analysisService = {
  runForProject: (projectId: string) =>
    apiRequest<ResearchAnalysis>(`/projects/${projectId}/analyses`, {
      method: "POST",
    }),

  listForProject: (projectId: string) =>
    apiRequest<ResearchAnalysisListResponse>(`/projects/${projectId}/analyses`),

  listAll: (projectId?: string) =>
    apiRequest<ResearchAnalysisListResponse>(
      `/analyses${projectId ? `?project_id=${encodeURIComponent(projectId)}` : ""}`
    ),

  get: (analysisId: string) => apiRequest<ResearchAnalysis>(`/analyses/${analysisId}`),

  remove: (analysisId: string) =>
    apiRequest<void>(`/analyses/${analysisId}`, {
      method: "DELETE",
    }),
};
