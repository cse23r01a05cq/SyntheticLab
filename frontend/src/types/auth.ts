export interface UserPreferences {
  default_geographic_location: string;
  default_persona_count: number;
  show_ai_disclaimers: boolean;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  organization: string;
  preferences: UserPreferences;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name: string;
  role: string;
  organization: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface UserUpdatePayload {
  full_name?: string;
  role?: string;
  organization?: string;
  preferences?: Partial<UserPreferences>;
}

export interface PasswordChangePayload {
  current_password: string;
  new_password: string;
}
