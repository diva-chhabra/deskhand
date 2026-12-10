// Business operations shared by the website (server actions) and the mobile API.
// Every write function takes the signed-in user and returns { ok, ... } or { ok: false, error }.

import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { messages, reviews, tasks, users, type User } from "@/db/schema";
import { isAdmin, needsTwoFactor } from "./auth";

const TWO_FACTOR_NEEDED = "Turn on two-factor authentication first (Account → Two-factor authentication).";
import { catalogItem, fieldOfTask, fieldsForSkills, knownSkills, parseStacks } from "./catalog";
import { config } from "./config";
import { db } from "./db";
import { emails, sendEmail } from "./email";
import { holdFunds, refundFunds, releaseFunds } from "./payments";
import {
  applyAction,
  computeFees,
  rankDevelopers,
  shouldAutoApprove,
  type DeveloperStats,
  type Role,
  type TaskAction,
  type TaskStatus,
} from "./tasks";

export type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });

// ---------- Accounts and profiles ----------

const ProfileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80).optional(),
  headline: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(1500).optional(),
  hourlyRate: z.coerce.number().min(20, "Minimum rate is $20/hour.").max(500, "Maximum rate is $500/hour.").optional(),
  // Unknown (renamed or retired) skills are dropped rather than blocking the save.
  stacks: z.array(z.string()).transform(knownSkills).refine((a) => a.length > 0, "Keep at least one skill.").optional(),
  available: z.boolean().optional(),
});

/** Everyone can change their name; developers also edit their public profile. */
export async function updateProfile(user: User, input: unknown): Promise<{ ok: true; user: User } | Fail> {
  const parsed = ProfileSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const p = parsed.data;
  if (user.role !== "DEVELOPER") {
    if (!p.name) return fail("Nothing to update.");
    const [u] = await db.update(users).set({ name: p.name }).where(eq(users.id, user.id)).returning();
    return { ok: true, user: u };
  }
  const [updated] = await db
    .update(users)
    .set({
      ...(p.name !== undefined && { name: p.name }),
      ...(p.headline !== undefined && { headline: p.headline }),
      ...(p.bio !== undefined && { bio: p.bio }),
      ...(p.hourlyRate !== undefined && { hourlyRateCents: Math.round(p.hourlyRate * 100) }),
      ...(p.stacks !== undefined && { stacks: p.stacks.join(",") }),
      ...(p.available !== undefined && { available: p.available }),
    })
    .where(eq(users.id, user.id))
    .returning();
  return { ok: true, user: updated };
}

export function publicUser(u: User) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    stacks: parseStacks(u.stacks),
    headline: u.headline,
    bio: u.bio,
    hourlyRateCents: u.hourlyRateCents,
    yearsExperience: u.yearsExperience,
    available: u.available,
    emailVerified: u.emailVerifiedAt != null,
    devStatus: u.devStatus,
    isAdmin: isAdmin(u),
    hasPassword: u.passwordHash != null,
    hasGoogle: u.googleId != null,
    profileComplete: u.role !== "DEVELOPER" || (u.hourlyRateCents > 0 && parseStacks(u.stacks).length > 0),
    fields: fieldsForSkills(parseStacks(u.stacks)).map((f) => ({ key: f.key, name: f.name, pro: f.pro })),
  };
}

/** Every developer with their rating and delivery record. Fine at launch scale; cache or denormalise later. */
export async function developerStats(ids?: string[]): Promise<(DeveloperStats & { user: User })[]> {
  const devs = await db.query.users.findMany({
    where: ids
      ? and(eq(users.role, "DEVELOPER"), isNull(users.deletedAt), inArray(users.id, ids))
      : and(eq(users.role, "DEVELOPER"), isNull(users.deletedAt)),
  });
  if (devs.length === 0) return [];
  const devIds = devs.map((d) => d.id);
  const [revs, done] = await Promise.all([
    db.query.reviews.findMany({ where: inArray(reviews.targetId, devIds), columns: { targetId: true, rating: true } }),
    db.query.tasks.findMany({ where: and(inArray(tasks.developerId, devIds), eq(tasks.status, "APPROVED")), columns: { developerId: true } }),
  ]);
  return devs.map((u) => {
    const mine = revs.filter((r) => r.targetId === u.id);
    return {
      user: u,
      id: u.id,
      name: u.name,
      role: u.role as Role,
      stacks: parseStacks(u.stacks),
      hourlyRateCents: u.hourlyRateCents,
      available: u.available,
      approved: u.devStatus === "APPROVED",
      reviewCount: mine.length,
      avgRating: mine.length ? Math.round((mine.reduce((s, r) => s + r.rating, 0) / mine.length) * 10) / 10 : null,
      completedCount: done.filter((t) => t.developerId === u.id).length,
    };
  });
}

function developerCard(d: DeveloperStats & { user: User }) {
  return {
    id: d.id,
    name: d.name,
    headline: d.user.headline,
    stacks: d.stacks,
    hourlyRateCents: d.hourlyRateCents,
    yearsExperience: d.user.yearsExperience,
    available: d.available,
    devStatus: d.user.devStatus,
    fields: fieldsForSkills(d.stacks).map((f) => ({ key: f.key, name: f.name, pro: f.pro })),
    avgRating: d.avgRating,
    reviewCount: d.reviewCount,
    completedCount: d.completedCount,
  };
}

/** Public profile: rate, skills, record and every review. */
export async function getDeveloperProfile(id: string) {
  const [stats] = await developerStats([id]);
  if (!stats) return null;
  const list = await db.query.reviews.findMany({
    where: eq(reviews.targetId, id),
    orderBy: desc(reviews.createdAt),
    with: { author: true, task: true },
  });
  return {
    ...developerCard(stats),
    bio: stats.user.bio,
    reviews: list.map((r) => ({
      id: r.id,
      rating: r.rating,
      body: r.body,
      authorName: r.author.name,
      taskTitle: r.task.title,
      category: catalogItem(r.task.category)?.name ?? r.task.category,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

// ---------- Posting ----------

export const TaskSchema = z.object({
  title: z.string().trim().min(8, "Give the task a clear title (8+ characters).").max(120),
  category: z.string().refine((k) => !!catalogItem(k), "Pick a task type."),
  description: z.string().trim().min(20, "Describe the problem in a bit more detail."),
  acceptance: z.string().trim().min(10, "Say what done looks like, e.g. tests pass and the bug can't be reproduced."),
  stacks: z.array(z.string()).min(1, "Pick at least one skill this task needs."),
  estimatedHours: z.coerce.number().int("Use whole hours.").min(1, "At least 1 hour.").max(40, "For more than 40 hours, split the task up."),
  budget: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().min(20).max(20000).optional()), // USD, optional
  dueDays: z.coerce.number().int().min(1).max(30),
});

/** Posts the brief. No money moves until the client hires someone. */
export async function createTask(user: User, input: unknown): Promise<{ ok: true; id: string } | Fail> {
  if (user.role !== "CLIENT") return fail("Only client accounts can post tasks.");
  if (config.requireEmailVerification && !user.emailVerifiedAt) return fail("Confirm your email first. We sent you a link when you signed up.");
  if (needsTwoFactor(user)) return fail(TWO_FACTOR_NEEDED);
  const parsed = TaskSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const d = parsed.data;
  const cat = fieldOfTask(d.category)!;
  const stray = d.stacks.filter((s) => !cat.skills.includes(s));
  if (stray.length) return fail(`${stray.join(", ")} ${stray.length === 1 ? "isn't a skill" : "aren't skills"} in ${cat.name}.`);

  const id = await db.transaction(async (tx) => {
    const [t] = await tx
      .insert(tasks)
      .values({
        title: d.title,
        category: d.category,
        description: d.description,
        acceptance: d.acceptance,
        stacks: d.stacks.join(","),
        estimatedHours: d.estimatedHours,
        budgetCents: d.budget ? Math.round(d.budget * 100) : null,
        dueAt: new Date(Date.now() + d.dueDays * 86400_000),
        clientId: user.id,
      })
      .returning({ id: tasks.id });
    await tx.insert(messages).values({ taskId: t.id, system: true, body: `${user.name} posted the task.` });
    return t.id;
  });
  return { ok: true, id };
}

/** Ranked developers for an open task: [0] is the recommendation, the rest are the other eligible choices. */
export async function getCandidates(user: User, taskId: string) {
  const task = await db.query.tasks.findFirst({ where: eq(tasks.id, taskId) });
  if (!task || task.clientId !== user.id) return null;
  const ranked = rankDevelopers(
    { stacks: parseStacks(task.stacks), estimatedHours: task.estimatedHours, budgetCents: task.budgetCents, clientId: task.clientId },
    await developerStats(),
  );
  return ranked.map((r) => ({
    developer: developerCard(r.developer),
    score: r.score,
    matchedStacks: r.matchedStacks,
    estimatedCostCents: r.estimatedCostCents,
    clientTotalCents: computeFees(r.estimatedCostCents).clientTotalCents,
    withinBudget: r.withinBudget,
    reasons: r.reasons,
  }));
}

// ---------- Lifecycle ----------

export type ActionInput = { type: string; prUrl?: unknown; developerId?: unknown };

const SIMPLE_ACTIONS = ["accept", "decline", "requestChanges", "approve", "dispute", "cancel"];

export async function performTaskAction(user: User, taskId: string, input: ActionInput): Promise<{ ok: true } | Fail> {
  let action: TaskAction;
  let hiredName = "";
  if (input.type === "submit") action = { type: "submit", prUrl: String(input.prUrl ?? "") };
  else if (input.type === "hire") {
    if (config.requireEmailVerification && !user.emailVerifiedAt) return fail("Confirm your email before hiring.");
    if (needsTwoFactor(user)) return fail(TWO_FACTOR_NEEDED);
    const [dev] = await developerStats([String(input.developerId ?? "")]);
    if (!dev) return fail("Pick a developer to hire.");
    hiredName = dev.name;
    action = { type: "hire", developer: dev };
  } else if (SIMPLE_ACTIONS.includes(input.type)) action = { type: input.type } as TaskAction;
  else return fail("Unknown action.");
  if (action.type === "accept" && config.requireEmailVerification && !user.emailVerifiedAt) return fail("Confirm your email before accepting work.");
  if (action.type === "accept" && needsTwoFactor(user)) return fail(TWO_FACTOR_NEEDED);

  try {
    await db.transaction(async (tx) => {
      const task = await tx.query.tasks.findFirst({ where: eq(tasks.id, taskId) });
      if (!task) throw new Error("Task not found.");

      const result = applyAction(
        {
          status: task.status as TaskStatus,
          clientId: task.clientId,
          developerId: task.developerId,
          revisionsUsed: task.revisionsUsed,
          submittedAt: task.submittedAt,
          stacks: parseStacks(task.stacks),
          estimatedHours: task.estimatedHours,
        },
        action,
        { id: user.id, role: user.role as Role },
      );
      if (!result.ok) throw new Error(result.error);

      // Guard against two people acting at once: only update if the status is unchanged.
      const updated = await tx
        .update(tasks)
        .set(result.patch)
        .where(and(eq(tasks.id, taskId), eq(tasks.status, task.status)))
        .returning({ id: tasks.id });
      if (updated.length !== 1) throw new Error("This task just changed. Refresh and try again.");

      if (result.payment?.kind === "hold") await holdFunds(tx, taskId, result.payment.priceCents);
      if (result.payment?.kind === "release") await releaseFunds(tx, taskId);
      if (result.payment?.kind === "refund") await refundFunds(tx, taskId);

      const who = hiredName ? ` (${hiredName})` : "";
      const extra = action.type === "requestChanges" ? ` (revision ${result.patch.revisionsUsed} of 2)` : "";
      await tx.insert(messages).values({ taskId, system: true, body: `${user.name} ${result.note}${who}${extra}.` });
    });
    await notify(taskId, action.type, user);
    return { ok: true };
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Something went wrong.");
  }
}

const NOTIFY: Partial<Record<TaskAction["type"], { to: "client" | "developer"; line: (actor: string) => string }>> = {
  hire: { to: "developer", line: (a) => `${a} wants to hire you` },
  accept: { to: "client", line: (a) => `${a} accepted your task` },
  decline: { to: "client", line: (a) => `${a} declined your task, so you can choose someone else` },
  submit: { to: "client", line: (a) => `${a} submitted the finished work for your review` },
  requestChanges: { to: "developer", line: (a) => `${a} asked for changes` },
  approve: { to: "developer", line: (a) => `${a} approved your work and payment was released` },
};

/** Emails the other person about what just happened. Never blocks the action. */
async function notify(taskId: string, type: TaskAction["type"], actor: User) {
  const rule = NOTIFY[type];
  if (!rule) return;
  const task = await db.query.tasks.findFirst({ where: eq(tasks.id, taskId), with: { client: true, developer: true } });
  const to = rule.to === "client" ? task?.client : task?.developer;
  if (!task || !to || to.deletedAt) return;
  await sendEmail({ to: to.email, ...emails.taskUpdate(to.name.split(" ")[0], rule.line(actor.name), task.title, `${config.siteUrl}/tasks/${task.id}`) });
}

/** Approves tasks whose PR has waited 72h. In production, run this from a cron job. */
export async function runAutoApprovals(): Promise<number> {
  const waiting = await db.query.tasks.findMany({ where: eq(tasks.status, "SUBMITTED") });
  let n = 0;
  for (const t of waiting) {
    if (!shouldAutoApprove({ status: "SUBMITTED", submittedAt: t.submittedAt })) continue;
    await db.transaction(async (tx) => {
      const updated = await tx
        .update(tasks)
        .set({ status: "APPROVED", closedAt: new Date() })
        .where(and(eq(tasks.id, t.id), eq(tasks.status, "SUBMITTED")))
        .returning({ id: tasks.id });
      if (updated.length !== 1) return;
      await releaseFunds(tx, t.id);
      await tx.insert(messages).values({ taskId: t.id, system: true, body: "No response in 72 hours, so the PR was approved automatically and payment released." });
      n++;
    });
  }
  return n;
}

// ---------- Chat and reviews ----------

const SECRET_PATTERNS = [/sk_(live|test)_[A-Za-z0-9]{10,}/, /AKIA[0-9A-Z]{16}/, /ghp_[A-Za-z0-9]{30,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];

export async function postMessage(user: User, taskId: string, raw: unknown): Promise<{ ok: true } | Fail> {
  const body = String(raw ?? "").trim();
  if (!body) return fail("Write a message first.");
  if (body.length > 4000) return fail("Keep messages under 4,000 characters.");
  if (SECRET_PATTERNS.some((p) => p.test(body))) {
    return fail("That looks like an API key or private key. Share secrets with a one-time link, never in chat.");
  }
  const task = await db.query.tasks.findFirst({ where: eq(tasks.id, taskId) });
  if (!task || !task.developerId || (task.clientId !== user.id && task.developerId !== user.id)) return fail("Chat opens once you've hired someone.");
  await db.insert(messages).values({ taskId, authorId: user.id, body });
  return { ok: true };
}

export async function postReview(user: User, taskId: string, ratingRaw: unknown, bodyRaw: unknown): Promise<{ ok: true } | Fail> {
  const rating = Number(ratingRaw);
  const body = String(bodyRaw ?? "").trim().slice(0, 1000);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail("Pick 1 to 5 stars.");

  const task = await db.query.tasks.findFirst({ where: eq(tasks.id, taskId) });
  if (!task || task.status !== "APPROVED" || !task.developerId) return fail("You can review once the task is approved.");
  const targetId = user.id === task.clientId ? task.developerId : user.id === task.developerId ? task.clientId : null;
  if (!targetId) return fail("You're not part of this task.");

  const existing = await db.query.reviews.findFirst({ where: and(eq(reviews.taskId, taskId), eq(reviews.authorId, user.id)) });
  if (existing) return fail("You've already reviewed this task.");
  await db.insert(reviews).values({ taskId, authorId: user.id, targetId, rating, body });
  return { ok: true };
}

// ---------- Reading ----------

type TaskRow = typeof tasks.$inferSelect;

export function taskSummary(t: TaskRow) {
  const fees = t.priceCents > 0 ? computeFees(t.priceCents) : null;
  return {
    id: t.id,
    title: t.title,
    category: t.category,
    categoryName: catalogItem(t.category)?.name ?? t.category,
    field: fieldOfTask(t.category)?.key ?? "dev",
    fieldName: fieldOfTask(t.category)?.name ?? "Software & IT",
    stacks: parseStacks(t.stacks),
    status: t.status as TaskStatus,
    estimatedHours: t.estimatedHours,
    budgetCents: t.budgetCents,
    hourlyRateCents: t.hourlyRateCents,
    priceCents: t.priceCents,
    clientTotalCents: fees?.clientTotalCents ?? null,
    developerPayoutCents: fees?.developerPayoutCents ?? null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

const ACTIVE: TaskStatus[] = ["CLAIMED", "SUBMITTED", "CHANGES_REQUESTED", "DISPUTED"];

/** Clients: their tasks. Developers: offers waiting for them, active work, and earnings. */
export async function listTasksFor(user: User) {
  await runAutoApprovals(); // cheap stand-in for a cron job
  if (user.role === "CLIENT") {
    const mine = await db.query.tasks.findMany({ where: eq(tasks.clientId, user.id), orderBy: desc(tasks.updatedAt) });
    return { role: "CLIENT" as const, tasks: mine.map(taskSummary) };
  }
  const mine = await db.query.tasks.findMany({ where: eq(tasks.developerId, user.id), orderBy: desc(tasks.updatedAt) });
  const offers = mine.filter((t) => t.status === "OFFERED");
  const active = mine.filter((t) => ACTIVE.includes(t.status as TaskStatus));
  const done = mine.filter((t) => t.status === "APPROVED");
  const earnedCents = done.reduce((s, t) => s + computeFees(t.priceCents).developerPayoutCents, 0);
  return { role: "DEVELOPER" as const, offers: offers.map(taskSummary), active: active.map(taskSummary), done: done.map(taskSummary), earnedCents };
}

/** Full task for one of its two parties, or null. */
export async function getTaskFor(user: User, id: string) {
  const task = await db.query.tasks.findFirst({
    where: eq(tasks.id, id),
    with: { client: true, developer: true, payment: true, messages: { orderBy: asc(messages.createdAt), with: { author: true } }, reviews: true },
  });
  if (!task) return null;
  const isClient = user.id === task.clientId;
  const isDeveloper = user.id === task.developerId;
  if (!isClient && !isDeveloper) return null;
  return { task, isClient, isDeveloper };
}

export type TaskDetail = NonNullable<Awaited<ReturnType<typeof getTaskFor>>>;

/** JSON shape the mobile app reads. */
export function taskDetailJson(user: User, d: TaskDetail) {
  const { task, isClient, isDeveloper } = d;
  const fees = task.priceCents > 0 ? computeFees(task.priceCents) : null;
  const myReview = task.reviews.find((r) => r.authorId === user.id);
  return {
    ...taskSummary(task),
    description: task.description,
    acceptance: task.acceptance,
    prUrl: task.prUrl,
    revisionsUsed: task.revisionsUsed,
    dueAt: task.dueAt?.toISOString() ?? null,
    fees,
    escrowStatus: task.payment?.status ?? null,
    client: { id: task.client.id, name: task.client.name },
    developer: task.developer
      ? { id: task.developer.id, name: task.developer.name, headline: task.developer.headline, stacks: parseStacks(task.developer.stacks), hourlyRateCents: task.developer.hourlyRateCents }
      : null,
    viewer: { isClient, isDeveloper, canHire: isClient && task.status === "OPEN" },
    myRating: myReview?.rating ?? null,
    messages: task.messages.map((m) => ({ id: m.id, body: m.body, system: m.system, authorId: m.authorId, authorName: m.author?.name ?? null, createdAt: m.createdAt.toISOString() })),
  };
}

// ---------- Admin: approve developers, settle disputes ----------

export async function adminOverview(admin: User) {
  if (!isAdmin(admin)) return null;
  const [devs, disputes] = await Promise.all([
    developerStats(),
    db.query.tasks.findMany({ where: eq(tasks.status, "DISPUTED"), with: { client: true, developer: true }, orderBy: desc(tasks.updatedAt) }),
  ]);
  const card = (d: (typeof devs)[number]) => ({ ...developerCard(d), email: d.user.email, bio: d.user.bio, createdAt: d.user.createdAt.toISOString(), emailVerified: d.user.emailVerifiedAt != null });
  return {
    pending: devs.filter((d) => d.user.devStatus === "PENDING").map(card),
    approved: devs.filter((d) => d.user.devStatus === "APPROVED").map(card),
    rejected: devs.filter((d) => d.user.devStatus === "REJECTED").map(card),
    disputes: disputes.map((t) => ({ ...taskSummary(t), prUrl: t.prUrl, clientName: t.client.name, developerName: t.developer?.name ?? "" })),
  };
}

export async function setDeveloperStatus(admin: User, developerId: string, status: unknown): Promise<{ ok: true } | Fail> {
  if (!isAdmin(admin)) return fail("Admins only.");
  if (status !== "APPROVED" && status !== "REJECTED" && status !== "PENDING") return fail("Unknown status.");
  const dev = await db.query.users.findFirst({ where: and(eq(users.id, developerId), eq(users.role, "DEVELOPER")) });
  if (!dev) return fail("Developer not found.");
  await db.update(users).set({ devStatus: status }).where(eq(users.id, developerId));
  if (status === "APPROVED" && dev.devStatus !== "APPROVED") {
    await sendEmail({ to: dev.email, ...emails.devApproved(dev.name.split(" ")[0], `${config.siteUrl}/pros/${dev.id}`) });
  }
  return { ok: true };
}

/** Settles a dispute: "release" pays the developer, "refund" returns the money to the client. */
export async function resolveDispute(admin: User, taskId: string, outcome: unknown): Promise<{ ok: true } | Fail> {
  if (!isAdmin(admin)) return fail("Admins only.");
  if (outcome !== "release" && outcome !== "refund") return fail("Choose release or refund.");
  const done = await db.transaction(async (tx) => {
    const updated = await tx
      .update(tasks)
      .set({ status: outcome === "release" ? "APPROVED" : "CANCELLED", closedAt: new Date() })
      .where(and(eq(tasks.id, taskId), eq(tasks.status, "DISPUTED")))
      .returning({ id: tasks.id });
    if (updated.length !== 1) return false;
    if (outcome === "release") await releaseFunds(tx, taskId);
    else await refundFunds(tx, taskId);
    await tx.insert(messages).values({
      taskId,
      system: true,
      body: outcome === "release" ? "Deskhand reviewed the dispute and released payment to the developer." : "Deskhand reviewed the dispute and refunded the client.",
    });
    return true;
  });
  return done ? { ok: true } : fail("That task isn't in dispute.");
}
