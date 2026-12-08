// Shapes returned by the Deskhand API (/api/v1). Kept in sync with src/lib/service.ts on the backend.

export type Role = "CLIENT" | "DEVELOPER";

export type TaskStatus = "OPEN" | "OFFERED" | "CLAIMED" | "SUBMITTED" | "CHANGES_REQUESTED" | "APPROVED" | "DISPUTED" | "CANCELLED";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  stacks: string[];
  headline: string;
  bio: string;
  hourlyRateCents: number;
  yearsExperience: number;
  available: boolean;
};

export type CatalogItem = { key: string; name: string; effort: string; hours: number; minCents: number; maxCents: number; example: string };

export type Catalog = { catalog: CatalogItem[]; stacks: string[]; clientFeeRate: number; developerFeeRate: number; maxRevisions: number };

export type TaskSummary = {
  id: string;
  title: string;
  category: string;
  categoryName: string;
  stacks: string[];
  status: TaskStatus;
  estimatedHours: number;
  budgetCents: number | null;
  hourlyRateCents: number | null;
  priceCents: number;
  clientTotalCents: number | null; // null until someone is hired
  developerPayoutCents: number | null;
  createdAt: string;
  updatedAt: string;
};

export type TaskList =
  | { role: "CLIENT"; tasks: TaskSummary[] }
  | { role: "DEVELOPER"; offers: TaskSummary[]; active: TaskSummary[]; done: TaskSummary[]; earnedCents: number };

export type Message = { id: string; body: string; system: boolean; authorId: string | null; authorName: string | null; createdAt: string };

export type TaskDetail = TaskSummary & {
  description: string;
  acceptance: string;
  prUrl: string | null;
  revisionsUsed: number;
  dueAt: string | null;
  fees: { priceCents: number; clientFeeCents: number; developerFeeCents: number; clientTotalCents: number; developerPayoutCents: number } | null;
  escrowStatus: "HELD" | "RELEASED" | "REFUNDED" | null;
  client: { id: string; name: string };
  developer: { id: string; name: string; headline: string; stacks: string[]; hourlyRateCents: number } | null;
  viewer: { isClient: boolean; isDeveloper: boolean; canHire: boolean };
  myRating: number | null;
  messages: Message[];
};

export type TaskActionType = "accept" | "decline" | "submit" | "requestChanges" | "approve" | "dispute" | "cancel";

export type DeveloperCard = {
  id: string;
  name: string;
  headline: string;
  stacks: string[];
  hourlyRateCents: number;
  yearsExperience: number;
  available: boolean;
  avgRating: number | null;
  reviewCount: number;
  completedCount: number;
};

export type Candidate = {
  developer: DeveloperCard;
  score: number;
  matchedStacks: string[];
  estimatedCostCents: number;
  clientTotalCents: number;
  withinBudget: boolean | null;
  reasons: string[];
};

export type Review = { id: string; rating: number; body: string; authorName: string; taskTitle: string; category: string; createdAt: string };

export type DeveloperProfile = DeveloperCard & { bio: string; reviews: Review[] };
