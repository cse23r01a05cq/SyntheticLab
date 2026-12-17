import { apiRequest } from "./api";
import type {
  ProjectCreatePayload,
  ProjectListResponse,
  ProjectUpdatePayload,
  ResearchProject,
} from "../types/project";

export interface ListProjectsParams {
  page?: number;
  page_size?: number;
  search?: string;
  category?: string;
  status?: string;
}

export const projectService = {
  list: (params: ListProjectsParams = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.page_size) query.set("page_size", String(params.page_size));
    if (params.search?.trim()) query.set("search", params.search.trim());
    if (params.category?.trim()) query.set("category", params.category.trim());
    if (params.status?.trim()) query.set("status", params.status.trim());
    const qs = query.toString();
    return apiRequest<ProjectListResponse>(`/projects${qs ? `?${qs}` : ""}`);
  },

  get: (projectId: string) => apiRequest<ResearchProject>(`/projects/${projectId}`),

  create: (payload: ProjectCreatePayload) =>
    apiRequest<ResearchProject>("/projects", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  update: (projectId: string, payload: ProjectUpdatePayload) =>
    apiRequest<ResearchProject>(`/projects/${projectId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  remove: (projectId: string) =>
    apiRequest<void>(`/projects/${projectId}`, {
      method: "DELETE",
    }),
};
