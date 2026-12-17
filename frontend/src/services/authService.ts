import { apiRequest } from "./api";
import type {
  LoginPayload,
  PasswordChangePayload,
  RegisterPayload,
  TokenResponse,
  User,
  UserUpdatePayload,
} from "../types/auth";

export const authService = {
  register: (payload: RegisterPayload) =>
    apiRequest<TokenResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: (payload: LoginPayload) =>
    apiRequest<TokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  me: () => apiRequest<User>("/auth/me"),

  logout: () =>
    apiRequest<{ message: string }>("/auth/logout", {
      method: "POST",
    }),

  updateProfile: (payload: UserUpdatePayload) =>
    apiRequest<User>("/users/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  changePassword: (payload: PasswordChangePayload) =>
    apiRequest<{ message: string }>("/users/me/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
