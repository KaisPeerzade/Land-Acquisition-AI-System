import type { Parcel, Project, ProjectInput, User } from "./types";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api";
let accessToken: string | null = null;

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (response.status === 204) return undefined as T;

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = typeof body === "object" && body !== null && "detail" in body
      ? String(body.detail)
      : `Request failed (${response.status})`;
    if (response.status === 401) accessToken = null;
    throw new ApiError(detail, response.status);
  }
  return body as T;
}

export const api = {
  async login(email: string, password: string): Promise<void> {
    const body = new URLSearchParams({ username: email, password });
    const response = await fetch(`${API_BASE}/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok || typeof payload !== "object" || payload === null || !("access_token" in payload)) {
      const detail = typeof payload === "object" && payload !== null && "detail" in payload
        ? String(payload.detail)
        : "Sign-in failed. Check the API connection and your credentials.";
      throw new ApiError(detail, response.status);
    }
    accessToken = String(payload.access_token);
  },
  logout(): void {
    accessToken = null;
  },
  me(): Promise<User> {
    return request<User>("/auth/me");
  },
  listProjects(): Promise<Project[]> {
    return request<Project[]>("/projects?limit=100");
  },
  createProject(input: ProjectInput): Promise<Project> {
    return request<Project>("/projects", { method: "POST", body: JSON.stringify(input) });
  },
  listParcels(projectId?: string): Promise<Parcel[]> {
    const query = projectId ? `?project_id=${encodeURIComponent(projectId)}` : "";
    return request<Parcel[]>(`/parcels${query}`);
  },
  createParcel(projectId: string, input: Pick<Parcel, "survey_number" | "village" | "area_ha" | "acquisition_status" | "legal_dispute">): Promise<Parcel> {
    return request<Parcel>(`/parcels?project_id=${encodeURIComponent(projectId)}`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  transitionProject(projectId: string, toStatus: string, comment?: string): Promise<Project> {
    return request<Project>(`/projects/${encodeURIComponent(projectId)}/transitions`, {
      method: "POST",
      body: JSON.stringify({ to_status: toStatus, comment }),
    });
  },
};
