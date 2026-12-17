import { apiRequest } from "./api";
import type {
  Persona,
  PersonaGeneratePayload,
  PersonaListResponse,
  PersonaUpdatePayload,
} from "../types/persona";

export interface ListPersonasParams {
  project_id?: string;
  search?: string;
  segment?: string;
  tech_familiarity?: string;
}

export const personaService = {
  generateForProject: (projectId: string, payload: PersonaGeneratePayload = {}) =>
    apiRequest<PersonaListResponse>(`/projects/${projectId}/personas/generate`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listForProject: (projectId: string, params: Omit<ListPersonasParams, "project_id"> = {}) => {
    const query = new URLSearchParams();
    if (params.search?.trim()) query.set("search", params.search.trim());
    if (params.segment?.trim()) query.set("segment", params.segment.trim());
    if (params.tech_familiarity?.trim()) {
      query.set("tech_familiarity", params.tech_familiarity.trim());
    }
    const qs = query.toString();
    return apiRequest<PersonaListResponse>(
      `/projects/${projectId}/personas${qs ? `?${qs}` : ""}`
    );
  },

  listAll: (params: ListPersonasParams = {}) => {
    const query = new URLSearchParams();
    if (params.project_id) query.set("project_id", params.project_id);
    if (params.search?.trim()) query.set("search", params.search.trim());
    if (params.segment?.trim()) query.set("segment", params.segment.trim());
    if (params.tech_familiarity?.trim()) {
      query.set("tech_familiarity", params.tech_familiarity.trim());
    }
    const qs = query.toString();
    return apiRequest<PersonaListResponse>(`/personas${qs ? `?${qs}` : ""}`);
  },

  get: (personaId: string) => apiRequest<Persona>(`/personas/${personaId}`),

  update: (personaId: string, payload: PersonaUpdatePayload) =>
    apiRequest<Persona>(`/personas/${personaId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  regenerate: (personaId: string) =>
    apiRequest<Persona>(`/personas/${personaId}/regenerate`, {
      method: "POST",
    }),

  remove: (personaId: string) =>
    apiRequest<void>(`/personas/${personaId}`, {
      method: "DELETE",
    }),
};
