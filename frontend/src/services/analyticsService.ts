import { apiRequest } from "./api";
import type { AnalyticsOverview } from "../types/analytics";

export const analyticsService = {
  getOverview: (projectId?: string) =>
    apiRequest<AnalyticsOverview>(
      `/analytics/overview${projectId ? `?project_id=${encodeURIComponent(projectId)}` : ""}`
    ),

  getForProject: (projectId: string) =>
    apiRequest<AnalyticsOverview>(`/projects/${projectId}/analytics`),
};
