import { ApiError, apiRequest } from "./api";
import type { ResearchReport, ResearchReportListResponse } from "../types/report";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "/api/v1";

export const reportService = {
  generate: (projectId: string, title?: string) =>
    apiRequest<ResearchReport>(`/projects/${projectId}/reports`, {
      method: "POST",
      body: JSON.stringify({ title }),
    }),

  listForProject: (projectId: string) =>
    apiRequest<ResearchReportListResponse>(`/projects/${projectId}/reports`),

  listAll: (projectId?: string) =>
    apiRequest<ResearchReportListResponse>(
      `/reports${projectId ? `?project_id=${encodeURIComponent(projectId)}` : ""}`
    ),

  get: (reportId: string) => apiRequest<ResearchReport>(`/reports/${reportId}`),

  remove: (reportId: string) =>
    apiRequest<void>(`/reports/${reportId}`, {
      method: "DELETE",
    }),

  downloadPdf: async (reportId: string, filename = `syntheticlab-report-${reportId}.pdf`) => {
    const token = localStorage.getItem("syntheticlab_token");
    const headers = new Headers();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const response = await fetch(`${API_BASE_URL}/reports/${reportId}/pdf`, {
      headers,
    });
    if (!response.ok) {
      throw new ApiError(response.status, "Failed to export PDF report");
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
