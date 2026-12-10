"use server";

// Website form handlers. The rules live in src/lib/service.ts and src/lib/auth.ts,
// shared with the mobile API.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as auth from "@/lib/auth";
import * as service from "@/lib/service";
import { clearMfaToken, clearReauthToken, clearSession, getMfaToken, getReauthToken, requireUser, setMfaToken, setSession } from "@/lib/session";

export type FormState = { error?: string; ok?: boolean; devLink?: string; recoveryCodes?: string[] } | undefined;

// ---------- Accounts ----------

export async function signUpAction(_: FormState, form: FormData): Promise<FormState> {
  const r = await auth.signUp({
    email: form.get("email"),
    password: form.get("password"),
    name: form.get("name"),
    role: form.get("role"),
    acceptTerms: form.get("acceptTerms") === "on",
    hourlyRate: form.get("hourlyRate") || undefined,
    headline: form.get("headline") || undefined,
    stacks: form.getAll("stacks"),
  });
  if (!r.ok) return { error: r.error };
  await setSession(r.token);
  if (r.user.emailVerifiedAt) redirect(r.user.role === "DEVELOPER" ? "/profile?welcome=1" : "/tasks");
  redirect(r.devLink ? `/check-email?dev=${encodeURIComponent(r.devLink)}` : "/check-email");
}

export async function logInAction(_: FormState, form: FormData): Promise<FormState> {
  const r = await auth.logIn({ email: form.get("email"), password: form.get("password") });
  if (!r.ok) return { error: r.error };
  const next = safeNext(form.get("next"));
  if ("mfaRequired" in r) {
    await setMfaToken(r.mfaToken);
    redirect(`/login/2fa?next=${encodeURIComponent(next)}`);
  }
  await setSession(r.token);
  redirect(next);
}

const safeNext = (raw: FormDataEntryValue | null) => {
  const next = String(raw ?? "");
  return next.startsWith("/") && !next.startsWith("//") ? next : "/tasks";
};

/** The second step of logging in: the 6-digit code from the authenticator app, or a backup code. */
export async function verifyMfaAction(_: FormState, form: FormData): Promise<FormState> {
  const token = await getMfaToken();
  if (!token) return { error: "That sign-in took too long. Log in again." };
  const r = await auth.completeMfa(token, form.get("code"));
  if (!r.ok) {
    if ("expired" in r && r.expired) await clearMfaToken(); // expired or already used: drop the cookie
    return { error: r.error };
  }
  await clearMfaToken();
  await setSession(r.token);
  redirect(safeNext(form.get("next")));
}

export async function logout() {
  await clearSession();
  redirect("/");
}

export async function forgotAction(_: FormState, form: FormData): Promise<FormState> {
  const r = await auth.requestPasswordReset(form.get("email"));
  return { ok: true, devLink: r.devLink };
}

export async function resetAction(_: FormState, form: FormData): Promise<FormState> {
  const r = await auth.resetPassword(String(form.get("token") ?? ""), String(form.get("password") ?? ""));
  if (!r.ok) return { error: r.error };
  if ("mfaRequired" in r) {
    await setMfaToken(r.mfaToken);
    redirect("/login/2fa?next=%2Ftasks%3Freset%3D1");
  }
  await setSession(r.token);
  redirect("/tasks?reset=1");
}

export async function resendVerificationAction(_: FormState): Promise<FormState> {
  const user = await requireUser();
  const r = await auth.resendVerification(user);
  return r.ok ? { ok: true, devLink: r.devLink } : { error: r.error };
}

export async function deleteAccountAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  if (form.get("confirm") !== "DELETE") return { error: 'Type DELETE in capitals to confirm.' };
  const r = await auth.deleteAccount(user, form.get("password"));
  if (!r.ok) return { error: r.error };
  await clearSession();
  redirect("/?deleted=1");
}

// ---------- Two-factor authentication ----------

/** Asks for the password again (or uses the fresh Google sign-in) before any authenticator secret is made. */
export async function startTwoFactorAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const reauthToken = await getReauthToken();
  const r = await auth.startTwoFactorSetup(user, { password: form.get("password"), reauthToken });
  if (reauthToken) await clearReauthToken(); // one-time: used up whether or not it worked
  if (!r.ok) return { error: r.error };
  revalidatePath("/account/2fa");
  return { ok: true };
}

export async function confirmTwoFactorAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = await auth.confirmTwoFactor(user, form.get("code"));
  if (!r.ok) return { error: r.error };
  // No revalidatePath here: the page would swap to its "on" view and the backup codes, shown once, would vanish.
  return { ok: true, recoveryCodes: r.recoveryCodes };
}

export async function disableTwoFactorAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = await auth.disableTwoFactor(user, form.get("password"), form.get("code"));
  if (!r.ok) return { error: r.error };
  revalidatePath("/account/2fa");
  return { ok: true };
}

export async function regenerateCodesAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = await auth.regenerateRecoveryCodes(user, form.get("code"));
  if (!r.ok) return { error: r.error };
  revalidatePath("/account/2fa");
  return { ok: true, recoveryCodes: r.recoveryCodes };
}

export async function saveName(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = await service.updateProfile(user, { name: form.get("name") });
  if (!r.ok) return { error: r.error };
  revalidatePath("/account");
  return { ok: true };
}

// ---------- Tasks ----------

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
  revalidatePath(`/pros/${user.id}`);
  return { saved: true };
}

// ---------- Admin ----------

export async function adminSetDeveloper(form: FormData) {
  const user = await requireUser();
  await service.setDeveloperStatus(user, String(form.get("id")), form.get("status"));
  revalidatePath("/admin");
}

export async function adminResolveDispute(form: FormData) {
  const user = await requireUser();
  await service.resolveDispute(user, String(form.get("id")), form.get("outcome"));
  revalidatePath("/admin");
}
