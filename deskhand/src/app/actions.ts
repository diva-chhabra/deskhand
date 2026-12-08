"use server";

// Website form handlers. The rules live in src/lib/service.ts, shared with the mobile API.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as service from "@/lib/service";
import { clearSession, requireUser, setSession } from "@/lib/session";

export type FormState = { error?: string } | undefined;

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const r = await service.loginOrSignup({
    email: form.get("email"),
    name: form.get("name"),
    role: form.get("role"),
    stacks: form.getAll("stacks"),
    hourlyRate: form.get("hourlyRate") || undefined,
    headline: form.get("headline") || undefined,
  });
  if (!r.ok) return { error: r.error };
  await setSession(r.user.id);
  redirect("/tasks");
}

export async function logout() {
  await clearSession();
  redirect("/");
}

export async function postTask(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = await service.createTask(user, {
    title: form.get("title"),
    category: form.get("category"),
    description: form.get("description"),
    acceptance: form.get("acceptance"),
    stacks: form.getAll("stacks"),
    estimatedHours: form.get("estimatedHours"),
    budget: form.get("budget"),
    dueDays: form.get("dueDays"),
  });
  if (!r.ok) return { error: r.error };
  redirect(`/tasks/${r.id}`);
}

export async function taskAction(taskId: string, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = await service.performTaskAction(user, taskId, {
    type: String(form.get("type") ?? ""),
    prUrl: form.get("prUrl"),
    developerId: form.get("developerId"),
  });
  if (!r.ok) return { error: r.error };
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/tasks");
  return undefined;
}

export async function sendMessage(taskId: string, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = await service.postMessage(user, taskId, form.get("body"));
  if (!r.ok) return { error: r.error };
  revalidatePath(`/tasks/${taskId}`);
  return undefined;
}

export async function leaveReview(taskId: string, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = await service.postReview(user, taskId, form.get("rating"), form.get("body"));
  if (!r.ok) return { error: r.error };
  revalidatePath(`/tasks/${taskId}`);
  return undefined;
}

export async function saveProfile(_: FormState, form: FormData): Promise<FormState & { saved?: boolean }> {
  const user = await requireUser();
  const r = await service.updateProfile(user, {
    headline: form.get("headline") ?? undefined,
    bio: form.get("bio") ?? undefined,
    hourlyRate: form.get("hourlyRate") ?? undefined,
    stacks: form.getAll("stacks"),
    available: form.get("available") === "on",
  });
  if (!r.ok) return { error: r.error };
  revalidatePath(`/developers/${user.id}`);
  return { saved: true };
}
