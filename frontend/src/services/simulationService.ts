import { apiRequest } from "./api";
import type { SimulationListResponse, SimulationSession } from "../types/simulation";

export const simulationService = {
  create: (projectId: string, question: string, personaIds: string[]) =>
    apiRequest<SimulationSession>(`/projects/${projectId}/simulations`, {
      method: "POST",
      body: JSON.stringify({ question, persona_ids: personaIds }),
    }),

  listForProject: (projectId: string) =>
    apiRequest<SimulationListResponse>(`/projects/${projectId}/simulations`),

  listAll: (projectId?: string) =>
    apiRequest<SimulationListResponse>(
      `/simulations${projectId ? `?project_id=${encodeURIComponent(projectId)}` : ""}`
    ),

  get: (simulationId: string) => apiRequest<SimulationSession>(`/simulations/${simulationId}`),

  remove: (simulationId: string) =>
    apiRequest<void>(`/simulations/${simulationId}`, {
      method: "DELETE",
    }),
};
