// Task catalog: the fixed-scope jobs clients can post, with guide prices in USD cents.

export type CatalogItem = {
  key: string;
  name: string;
  effort: string;
  minCents: number;
  maxCents: number;
  hours: number; // typical estimate, pre-filled on the brief
  example: string;
};

export const CATALOG: CatalogItem[] = [
  { key: "bug", hours: 2, name: "Fix a bug", effort: "1–3 hours", minCents: 10000, maxCents: 30000, example: "Stripe webhook creates duplicate orders" },
  { key: "feature", hours: 5, name: "Small feature", effort: "3–8 hours", minCents: 25000, maxCents: 80000, example: "Add CSV export to the admin table" },
  { key: "devops", hours: 4, name: "Deploy or CI/CD", effort: "2–6 hours", minCents: 20000, maxCents: 60000, example: "Set up GitHub Actions with tests and preview deploys" },
  { key: "integration", hours: 5, name: "Third-party integration", effort: "3–8 hours", minCents: 30000, maxCents: 80000, example: "Add Google sign-in to existing auth" },
  { key: "review", hours: 3, name: "Code or security review", effort: "2–4 hours", minCents: 20000, maxCents: 50000, example: "Review our API before launch" },
  { key: "pairing", hours: 1, name: "Live pairing session", effort: "30 or 60 minutes", minCents: 6000, maxCents: 11000, example: "Debug a failing build together" },
];

export const STACKS = [
  "Next.js", "React", "Node", "TypeScript", "Python", "Django", "Rails",
  "Postgres", "Prisma", "AWS", "Vercel", "Docker", "Stripe", "Auth.js",
] as const;

export function catalogItem(key: string): CatalogItem | undefined {
  return CATALOG.find((c) => c.key === key);
}

export function formatUSD(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

/** Whole-dollar format for guide prices, e.g. "$100". */
export function formatUSDShort(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(cents / 100);
}

export function parseStacks(s: string): string[] {
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}
