// Thin client for the Deskhand backend's /api/v1 endpoints.

import type { Candidate, Catalog, DeveloperProfile, Role, TaskActionType, TaskDetail, TaskList, User } from "./types";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/$/, "");

export type SignInInput = { email: string; name: string; role: Role; stacks: string[]; hourlyRate?: number; headline?: string };

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

// Requests wait until the saved sign-in has been read from storage, so a screen opened
// straight from a link or notification doesn't fire before the token is restored.
let markReady: () => void = () => undefined;
const ready = new Promise<void>((resolve) => (markReady = resolve));

export function configureApi(opts: { token: string | null; onUnauthorized?: () => void }) {
  authToken = opts.token;
  if (opts.onUnauthorized) onUnauthorized = opts.onUnauthorized;
  markReady();
}

async function request<T>(path: string, init: { method?: "GET" | "POST"; body?: unknown } = {}): Promise<T> {
  await ready;
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, {
      method: init.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(`Can't reach Deskhand at ${API_URL}. Is the server running?`, 0);
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (res.status === 401) onUnauthorized?.();
  if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status}).`, res.status);
  return data as T;
}

export const api = {
  login: (input: SignInInput) => request<{ token: string; user: User }>("/login", { method: "POST", body: input }),
  me: () => request<{ user: User }>("/me"),
  updateProfile: (input: { headline?: string; bio?: string; hourlyRate?: number; stacks?: string[]; available?: boolean }) =>
    request<{ user: User }>("/me", { method: "POST", body: input }),
  developer: (id: string) => request<{ developer: DeveloperProfile }>(`/developers/${id}`),
  candidates: (taskId: string) => request<{ recommended: Candidate | null; others: Candidate[] }>(`/tasks/${taskId}/candidates`),
  hire: (taskId: string, developerId: string) =>
    request<{ task: TaskDetail }>(`/tasks/${taskId}/actions`, { method: "POST", body: { type: "hire", developerId } }),
  catalog: () => request<Catalog>("/catalog"),
  tasks: () => request<TaskList>("/tasks"),
  task: (id: string) => request<{ task: TaskDetail }>(`/tasks/${id}`),
  createTask: (input: {
    title: string;
    category: string;
    description: string;
    acceptance: string;
    stacks: string[];
    estimatedHours: number;
    budget?: number;
    dueDays: number;
  }) =>
    request<{ id: string }>("/tasks", { method: "POST", body: input }),
  act: (id: string, type: TaskActionType, prUrl?: string) =>
    request<{ task: TaskDetail }>(`/tasks/${id}/actions`, { method: "POST", body: { type, prUrl } }),
  message: (id: string, body: string) => request<{ task: TaskDetail }>(`/tasks/${id}/messages`, { method: "POST", body: { body } }),
  review: (id: string, rating: number, body: string) =>
    request<{ task: TaskDetail }>(`/tasks/${id}/reviews`, { method: "POST", body: { rating, body } }),
};
