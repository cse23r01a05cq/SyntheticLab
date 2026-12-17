import { apiRequest } from "./api";
import type {
  ConceptTest,
  ConceptTestCreatePayload,
  ConceptTestListResponse,
} from "../types/conceptTest";

export const conceptTestService = {
  create: (projectId: string, payload: ConceptTestCreatePayload) =>
    apiRequest<ConceptTest>(`/projects/${projectId}/concept-tests`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listForProject: (projectId: string) =>
    apiRequest<ConceptTestListResponse>(`/projects/${projectId}/concept-tests`),

  listAll: (projectId?: string) =>
    apiRequest<ConceptTestListResponse>(
      `/concept-tests${projectId ? `?project_id=${encodeURIComponent(projectId)}` : ""}`
    ),

  get: (conceptTestId: string) => apiRequest<ConceptTest>(`/concept-tests/${conceptTestId}`),

  remove: (conceptTestId: string) =>
    apiRequest<void>(`/concept-tests/${conceptTestId}`, {
      method: "DELETE",
    }),
};
