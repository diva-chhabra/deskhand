// Task lifecycle rules, fees and developer recommendations. Pure functions: no database
// access, so they are easy to test (see tests/tasks.test.ts).
//
// Flow: the client posts a brief in a category -> sees a recommended professional plus every other
// eligible one -> hires one (escrow funded at rate x estimated hours) -> the professional accepts or
// declines -> does the work and submits a link to it -> the client approves (payment released) or asks
// for changes.
//
// Naming: role "DEVELOPER" in the database means a professional in any category (accountant,
// planner, developer...). "stacks" means the skills a professional or task needs.

export const TASK_STATUSES = [
  "OPEN", // posted; the client is choosing a developer
  "OFFERED", // the client hired someone; waiting for them to accept
  "CLAIMED", // the developer accepted and is working on it
  "SUBMITTED", // PR submitted, waiting for client review
  "CHANGES_REQUESTED", // client asked for a revision
  "APPROVED", // client approved (or auto-approved); payment released
  "DISPUTED", // client rejected after all revisions; a reviewer decides
  "CANCELLED", // client cancelled before work started; payment refunded
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export type Role = "CLIENT" | "DEVELOPER";

export const MAX_REVISIONS = 2;
export const AUTO_APPROVE_HOURS = 72;
export const CLIENT_FEE_RATE = 0.1; // added on top of the price, paid by the client
export const DEVELOPER_FEE_RATE = 0.1; // taken from the developer's payout

export type Candidate = { id: string; role: Role; stacks: string[]; hourlyRateCents: number; available: boolean; approved: boolean };

export type TaskAction =
  | { type: "hire"; developer: Candidate }
  | { type: "accept" }
  | { type: "decline" }
  | { type: "submit"; prUrl: string }
  | { type: "requestChanges" }
  | { type: "approve" }
  | { type: "dispute" }
  | { type: "cancel" };

export type TaskSnapshot = {
  status: TaskStatus;
  clientId: string;
  developerId: string | null;
  revisionsUsed: number;
  submittedAt: Date | null;
  stacks: string[];
  estimatedHours: number;
};

export type Actor = { id: string; role: Role };

export type TaskPatch = {
  status: TaskStatus;
  developerId?: string | null;
  priceCents?: number;
  hourlyRateCents?: number | null;
  prUrl?: string;
  revisionsUsed?: number;
  offeredAt?: Date | null;
  claimedAt?: Date;
  submittedAt?: Date;
  closedAt?: Date;
};

/** Money side effect the caller must perform alongside the patch. */
export type PaymentEffect = { kind: "hold"; priceCents: number } | { kind: "release" } | { kind: "refund" } | null;

export type ActionResult =
  | { ok: true; patch: TaskPatch; payment: PaymentEffect; note: string }
  | { ok: false; error: string };

const fail = (error: string): ActionResult => ({ ok: false, error });

/** The finished work is shared as a secure link: a pull request, a Google Drive or Dropbox file, a shared doc... */
export function isValidDeliveryUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" && u.hostname.includes(".") && !u.username && !u.password && url.trim().length <= 2000;
  } catch {
    return false;
  }
}

export function isEligible(dev: Candidate, taskStacks: string[], clientId?: string): boolean {
  return (
    dev.role === "DEVELOPER" &&
    dev.approved &&
    dev.available &&
    dev.hourlyRateCents > 0 &&
    dev.id !== clientId &&
    matchScore(dev.stacks, taskStacks) > 0
  );
}

export function applyAction(task: TaskSnapshot, action: TaskAction, actor: Actor, now = new Date()): ActionResult {
  const isClient = actor.id === task.clientId;
  const isDeveloper = task.developerId !== null && actor.id === task.developerId;

  switch (action.type) {
    case "hire": {
      if (!isClient) return fail("Only the client can hire for this task.");
      if (task.status !== "OPEN") return fail("Someone is already hired for this task.");
      if (!isEligible(action.developer, task.stacks, task.clientId)) return fail("That professional isn't available for this task's skills.");
      const priceCents = action.developer.hourlyRateCents * task.estimatedHours;
      return {
        ok: true,
        patch: { status: "OFFERED", developerId: action.developer.id, hourlyRateCents: action.developer.hourlyRateCents, priceCents, offeredAt: now },
        payment: { kind: "hold", priceCents },
        note: "hired a professional; escrow funded",
      };
    }
    case "accept": {
      if (!isDeveloper) return fail("Only the hired professional can accept.");
      if (task.status !== "OFFERED") return fail("There's no offer to accept.");
      return { ok: true, patch: { status: "CLAIMED", claimedAt: now }, payment: null, note: "accepted the task" };
    }
    case "decline": {
      if (!isDeveloper) return fail("Only the hired professional can decline.");
      if (task.status !== "OFFERED") return fail("There's no offer to decline.");
      return {
        ok: true,
        patch: { status: "OPEN", developerId: null, hourlyRateCents: null, priceCents: 0, offeredAt: null },
        payment: { kind: "refund" },
        note: "declined the task; escrow refunded so you can choose someone else",
      };
    }
    case "submit": {
      if (!isDeveloper) return fail("Only the hired professional can submit work.");
      if (task.status !== "CLAIMED" && task.status !== "CHANGES_REQUESTED") return fail("There's nothing to submit right now.");
      if (!isValidDeliveryUrl(action.prUrl)) return fail("Add a secure link (https://...) to the finished work, e.g. a shared Google Drive file or a pull request.");
      return { ok: true, patch: { status: "SUBMITTED", prUrl: action.prUrl.trim(), submittedAt: now }, payment: null, note: "submitted the finished work" };
    }
    case "requestChanges": {
      if (!isClient) return fail("Only the client can request changes.");
      if (task.status !== "SUBMITTED") return fail("There's no submission to review.");
      if (task.revisionsUsed >= MAX_REVISIONS) return fail(`All ${MAX_REVISIONS} revisions are used. Approve or open a dispute.`);
      return { ok: true, patch: { status: "CHANGES_REQUESTED", revisionsUsed: task.revisionsUsed + 1 }, payment: null, note: "requested changes" };
    }
    case "approve": {
      if (!isClient) return fail("Only the client can approve.");
      if (task.status !== "SUBMITTED") return fail("There's no submission to approve.");
      return { ok: true, patch: { status: "APPROVED", closedAt: now }, payment: { kind: "release" }, note: "approved the work; payment released" };
    }
    case "dispute": {
      if (!isClient) return fail("Only the client can open a dispute.");
      if (task.status !== "SUBMITTED") return fail("You can only dispute submitted work.");
      if (task.revisionsUsed < MAX_REVISIONS) return fail("Request changes first; disputes open after all revisions are used.");
      return { ok: true, patch: { status: "DISPUTED" }, payment: null, note: "opened a dispute; a senior reviewer will decide" };
    }
    case "cancel": {
      if (!isClient) return fail("Only the client can cancel.");
      if (task.status === "OPEN") return { ok: true, patch: { status: "CANCELLED", closedAt: now }, payment: null, note: "cancelled the task" };
      if (task.status === "OFFERED") {
        return { ok: true, patch: { status: "CANCELLED", closedAt: now }, payment: { kind: "refund" }, note: "cancelled the task; escrow refunded" };
      }
      return fail("Tasks can only be cancelled before the professional starts.");
    }
  }
}

/** True if a submitted task has waited long enough to approve automatically. */
export function shouldAutoApprove(task: { status: TaskStatus; submittedAt: Date | null }, now = new Date()): boolean {
  if (task.status !== "SUBMITTED" || !task.submittedAt) return false;
  return now.getTime() - task.submittedAt.getTime() >= AUTO_APPROVE_HOURS * 3600 * 1000;
}

export function computeFees(priceCents: number) {
  if (!Number.isInteger(priceCents) || priceCents <= 0) throw new Error("Price must be a positive whole number of cents.");
  const clientFeeCents = Math.round(priceCents * CLIENT_FEE_RATE);
  const developerFeeCents = Math.round(priceCents * DEVELOPER_FEE_RATE);
  return {
    priceCents,
    clientFeeCents,
    developerFeeCents,
    clientTotalCents: priceCents + clientFeeCents,
    developerPayoutCents: priceCents - developerFeeCents,
    platformRevenueCents: clientFeeCents + developerFeeCents,
  };
}

const norm = (s: string) => s.trim().toLowerCase();

export function matchScore(devStacks: string[], taskStacks: string[]): number {
  const dev = new Set(devStacks.map(norm));
  return taskStacks.filter((s) => dev.has(norm(s))).length;
}

// ---------- Recommendations ----------

export type DeveloperStats = Candidate & { name: string; avgRating: number | null; reviewCount: number; completedCount: number };

export type Recommendation<D extends DeveloperStats> = {
  developer: D;
  score: number; // 0-100
  matchedStacks: string[];
  estimatedCostCents: number; // rate x estimated hours, before the client fee
  withinBudget: boolean | null; // null when the client gave no budget
  reasons: string[]; // plain-language "why", shown on the top pick
};

/** Weight of each factor in the 0-100 score. Tune with real data. */
export const SCORE_WEIGHTS = { stackCoverage: 40, rating: 30, experience: 15, price: 15 };

/**
 * Ranks every eligible developer for a task. The first entry is the recommendation;
 * the rest are shown so the client can choose for themselves.
 * Rating uses a Bayesian average (prior 4.2 from 3 reviews) so one 5-star review doesn't beat fifty 4.9s,
 * and a developer with no reviews starts below a proven one.
 */
export function rankDevelopers<D extends DeveloperStats>(
  task: { stacks: string[]; estimatedHours: number; budgetCents: number | null; clientId?: string },
  developers: D[],
): Recommendation<D>[] {
  const eligible = developers.filter((d) => isEligible(d, task.stacks, task.clientId));
  if (eligible.length === 0) return [];
  const cheapest = Math.min(...eligible.map((d) => d.hourlyRateCents));

  const ranked = eligible.map((d) => {
    const matchedStacks = task.stacks.filter((s) => d.stacks.map(norm).includes(norm(s)));
    const coverage = matchedStacks.length / task.stacks.length;
    const bayes = ((d.avgRating ?? 0) * d.reviewCount + 4.2 * 3) / (d.reviewCount + 3);
    const ratingScore = Math.max(0, Math.min(1, (bayes - 3) / 2));
    const experience = Math.min(d.completedCount, 20) / 20;
    const cost = d.hourlyRateCents * task.estimatedHours;
    const withinBudget = task.budgetCents == null ? null : cost <= task.budgetCents;
    const priceScore = withinBudget === false ? Math.max(0, 1 - (cost - task.budgetCents!) / task.budgetCents!) * 0.5 : cheapest / d.hourlyRateCents;

    const score =
      SCORE_WEIGHTS.stackCoverage * coverage + SCORE_WEIGHTS.rating * ratingScore + SCORE_WEIGHTS.experience * experience + SCORE_WEIGHTS.price * priceScore;

    const reasons: string[] = [];
    reasons.push(
      matchedStacks.length === task.stacks.length
        ? task.stacks.length === 1
          ? `Has the skill you need (${matchedStacks[0]})`
          : `Has all ${task.stacks.length} skills you need (${matchedStacks.join(", ")})`
        : `Has ${matchedStacks.join(", ")}`,
    );
    if (d.reviewCount > 0 && d.avgRating != null) reasons.push(`Rated ${d.avgRating.toFixed(1)} from ${d.reviewCount} review${d.reviewCount === 1 ? "" : "s"}`);
    else reasons.push("New on Deskhand: passed the trial task, no client reviews yet");
    if (d.completedCount > 0) reasons.push(`${d.completedCount} task${d.completedCount === 1 ? "" : "s"} delivered on Deskhand`);
    if (withinBudget === true) reasons.push("Within your budget");

    return { developer: d, score: Math.round(score * 10) / 10, matchedStacks, estimatedCostCents: cost, withinBudget, reasons };
  });

  return ranked.sort((a, b) => b.score - a.score || a.developer.hourlyRateCents - b.developer.hourlyRateCents);
}

export const STATUS_LABEL: Record<TaskStatus, string> = {
  OPEN: "Choosing a professional",
  OFFERED: "Waiting for the professional to accept",
  CLAIMED: "In progress",
  SUBMITTED: "Work ready for review",
  CHANGES_REQUESTED: "Changes requested",
  APPROVED: "Approved and paid",
  DISPUTED: "In dispute",
  CANCELLED: "Cancelled",
};
