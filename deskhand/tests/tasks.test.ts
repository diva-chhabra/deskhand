import { describe, expect, it } from "vitest";
import {
  applyAction,
  computeFees,
  isValidDeliveryUrl,
  rankDevelopers,
  shouldAutoApprove,
  type Actor,
  type Candidate,
  type DeveloperStats,
  type TaskSnapshot,
} from "../src/lib/tasks";

const client: Actor = { id: "c1", role: "CLIENT" };
const devActor: Actor = { id: "d1", role: "DEVELOPER" };
const otherDev: Actor = { id: "d2", role: "DEVELOPER" };
const maya: Candidate = { id: "d1", role: "DEVELOPER", stacks: ["Next.js", "Stripe"], hourlyRateCents: 9000, available: true, approved: true };

const base = (over: Partial<TaskSnapshot> = {}): TaskSnapshot => ({
  status: "OPEN",
  clientId: "c1",
  developerId: null,
  revisionsUsed: 0,
  submittedAt: null,
  stacks: ["Next.js", "Stripe"],
  estimatedHours: 3,
  ...over,
});

const PR = "https://github.com/acme/shop/pull/212";

describe("hiring", () => {
  it("prices the task at rate x hours and holds escrow", () => {
    const r = applyAction(base(), { type: "hire", developer: maya }, client);
    expect(r.ok && r.patch.status).toBe("OFFERED");
    expect(r.ok && r.patch.priceCents).toBe(27000);
    expect(r.ok && r.payment).toEqual({ kind: "hold", priceCents: 27000 });
  });
  it("rejects ineligible developers", () => {
    expect(applyAction(base(), { type: "hire", developer: { ...maya, stacks: ["Rails"] } }, client).ok).toBe(false);
    expect(applyAction(base(), { type: "hire", developer: { ...maya, available: false } }, client).ok).toBe(false);
    expect(applyAction(base(), { type: "hire", developer: { ...maya, hourlyRateCents: 0 } }, client).ok).toBe(false);
    expect(applyAction(base(), { type: "hire", developer: { ...maya, approved: false } }, client).ok).toBe(false);
  });
  it("only the client can hire, and only once", () => {
    expect(applyAction(base(), { type: "hire", developer: maya }, devActor).ok).toBe(false);
    expect(applyAction(base({ status: "OFFERED", developerId: "d1" }), { type: "hire", developer: maya }, client).ok).toBe(false);
  });
});

describe("accepting and declining", () => {
  const offered = base({ status: "OFFERED", developerId: "d1" });
  it("the hired developer can accept", () => {
    const r = applyAction(offered, { type: "accept" }, devActor);
    expect(r.ok && r.patch.status).toBe("CLAIMED");
  });
  it("declining reopens the task and refunds", () => {
    const r = applyAction(offered, { type: "decline" }, devActor);
    expect(r.ok && r.patch.status).toBe("OPEN");
    expect(r.ok && r.patch.developerId).toBe(null);
    expect(r.ok && r.payment).toEqual({ kind: "refund" });
  });
  it("other developers can't accept", () => {
    expect(applyAction(offered, { type: "accept" }, otherDev).ok).toBe(false);
  });
});

describe("submitting and reviewing", () => {
  const claimed = base({ status: "CLAIMED", developerId: "d1" });

  it("accepts any secure link to the finished work", () => {
    expect(applyAction(claimed, { type: "submit", prUrl: "not a link" }, devActor).ok).toBe(false);
    expect(applyAction(claimed, { type: "submit", prUrl: "http://insecure.example.com/file" }, devActor).ok).toBe(false);
    expect(applyAction(claimed, { type: "submit", prUrl: PR }, devActor).ok).toBe(true);
    expect(applyAction(claimed, { type: "submit", prUrl: "https://drive.google.com/file/d/abc123/view" }, devActor).ok).toBe(true);
  });

  const submitted = base({ status: "SUBMITTED", developerId: "d1", submittedAt: new Date() });

  it("approval releases payment", () => {
    const r = applyAction(submitted, { type: "approve" }, client);
    expect(r.ok && r.payment).toEqual({ kind: "release" });
  });
  it("allows two revisions, then only approve or dispute", () => {
    expect(applyAction(submitted, { type: "requestChanges" }, client).ok).toBe(true);
    const used = { ...submitted, revisionsUsed: 2 };
    expect(applyAction(used, { type: "requestChanges" }, client).ok).toBe(false);
    expect(applyAction(used, { type: "dispute" }, client).ok).toBe(true);
  });
  it("developers can't approve their own work", () => {
    expect(applyAction(submitted, { type: "approve" }, devActor).ok).toBe(false);
  });
});

describe("cancelling", () => {
  it("open tasks cancel with nothing to refund; offered tasks refund", () => {
    const open = applyAction(base(), { type: "cancel" }, client);
    expect(open.ok && open.payment).toBe(null);
    const offered = applyAction(base({ status: "OFFERED", developerId: "d1" }), { type: "cancel" }, client);
    expect(offered.ok && offered.payment).toEqual({ kind: "refund" });
  });
  it("can't cancel once work has started", () => {
    expect(applyAction(base({ status: "CLAIMED", developerId: "d1" }), { type: "cancel" }, client).ok).toBe(false);
  });
});

describe("recommendations", () => {
  const dev = (over: Partial<DeveloperStats>): DeveloperStats => ({
    id: "x", name: "X", role: "DEVELOPER", stacks: ["Next.js", "Stripe"], hourlyRateCents: 8000, available: true, approved: true,
    avgRating: 4.8, reviewCount: 10, completedCount: 10, ...over,
  });
  const task = { stacks: ["Next.js", "Stripe"], estimatedHours: 3, budgetCents: null, clientId: "c1" };

  it("puts full stack coverage and strong reviews first", () => {
    const r = rankDevelopers(task, [
      dev({ id: "partial", stacks: ["Next.js"] }),
      dev({ id: "full" }),
      dev({ id: "new", avgRating: null, reviewCount: 0, completedCount: 0 }),
    ]);
    expect(r.map((x) => x.developer.id)).toEqual(["full", "new", "partial"]);
    expect(r[0].reasons[0]).toContain("Has all 2 skills you need");
  });
  it("leaves out unapproved, unavailable, rate-less and non-matching developers, and the client", () => {
    const r = rankDevelopers(task, [dev({ id: "a", available: false }), dev({ id: "b", hourlyRateCents: 0 }), dev({ id: "c", stacks: ["Rails"] }), dev({ id: "c1" }), dev({ id: "p", approved: false })]);
    expect(r).toEqual([]);
  });
  it("one 5-star review doesn't beat a long strong record", () => {
    const r = rankDevelopers(task, [dev({ id: "lucky", avgRating: 5, reviewCount: 1, completedCount: 1 }), dev({ id: "proven", avgRating: 4.9, reviewCount: 40, completedCount: 40 })]);
    expect(r[0].developer.id).toBe("proven");
  });
  it("penalises going over budget and says when it's within budget", () => {
    const r = rankDevelopers({ ...task, budgetCents: 30000 }, [dev({ id: "pricey", hourlyRateCents: 20000 }), dev({ id: "fits", hourlyRateCents: 9000 })]);
    expect(r[0].developer.id).toBe("fits");
    expect(r[0].withinBudget).toBe(true);
    expect(r[0].reasons).toContain("Within your budget");
    expect(r[1].withinBudget).toBe(false);
    expect(r[0].estimatedCostCents).toBe(27000);
  });
});

describe("auto-approve and fees", () => {
  const now = new Date("2026-11-17T12:00:00Z");
  it("fires after 72 hours", () => {
    expect(shouldAutoApprove({ status: "SUBMITTED", submittedAt: new Date("2026-11-14T12:00:00Z") }, now)).toBe(true);
    expect(shouldAutoApprove({ status: "SUBMITTED", submittedAt: new Date("2026-11-14T13:00:00Z") }, now)).toBe(false);
  });
  it("matches the plan's worked example on a $300 task", () => {
    const f = computeFees(30000);
    expect([f.clientTotalCents, f.developerPayoutCents, f.platformRevenueCents]).toEqual([33000, 27000, 6000]);
  });
  it("validates delivery links", () => {
    expect(isValidDeliveryUrl("https://gitlab.com/acme/shop/-/merge_requests/4")).toBe(true);
    expect(isValidDeliveryUrl("https://www.dropbox.com/s/xyz/report.pdf")).toBe(true);
    expect(isValidDeliveryUrl("javascript:alert(1)")).toBe(false);
    expect(isValidDeliveryUrl("https://user:pass@example.com")).toBe(false);
  });
});

import { knownSkills } from "../src/lib/catalog";

describe("skills list", () => {
  it("drops retired skills instead of blocking a profile save", () => {
    expect(knownSkills(["Node", "Some Retired Skill", "Xero", "Node"])).toEqual(["Node", "Xero"]);
  });
});
