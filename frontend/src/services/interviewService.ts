import { apiRequest } from "./api";
import type {
  InterviewDetail,
  InterviewListResponse,
  InterviewTurnResponse,
} from "../types/interview";

export const interviewService = {
  create: (projectId: string, personaId: string, title?: string) =>
    apiRequest<InterviewDetail>(`/projects/${projectId}/interviews`, {
      method: "POST",
      body: JSON.stringify({ persona_id: personaId, title }),
    }),

  listForProject: (projectId: string) =>
    apiRequest<InterviewListResponse>(`/projects/${projectId}/interviews`),

  listAll: (projectId?: string) =>
    apiRequest<InterviewListResponse>(
      `/interviews${projectId ? `?project_id=${encodeURIComponent(projectId)}` : ""}`
    ),

  get: (interviewId: string) => apiRequest<InterviewDetail>(`/interviews/${interviewId}`),

  askQuestion: (interviewId: string, question: string) =>
    apiRequest<InterviewTurnResponse>(`/interviews/${interviewId}/messages`, {
      method: "POST",
      body: JSON.stringify({ question }),
    }),

  remove: (interviewId: string) =>
    apiRequest<void>(`/interviews/${interviewId}`, {
      method: "DELETE",
    }),
};
