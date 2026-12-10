// Categories, the skills professionals pick within each, and the task types clients can post.
// To add a category or task type, edit FIELDS below. Keys must stay unique and never change
// once tasks exist (they're stored in the database); names can change freely.

export type CatalogItem = {
  key: string; // unique across all categories
  field: string; // category key
  name: string;
  effort: string;
  hours: number; // typical estimate, pre-filled on the brief
  example: string;
};

export type Field = {
  key: string;
  name: string;
  pro: string; // what to call a professional in this category
  blurb: string;
  skills: string[];
  tasks: Omit<CatalogItem, "field">[];
};

export const FIELDS: Field[] = [
  {
    key: "dev",
    name: "Software & IT",
    pro: "Developer",
    blurb: "Bug fixes, features, deployments, websites and shops",
    skills: ["Next.js", "React", "Node", "TypeScript", "Python", "Django", "Rails", "Postgres", "Prisma", "AWS", "Vercel", "Docker", "Stripe", "Auth.js", "WordPress", "Shopify"],
    tasks: [
      { key: "bug", name: "Fix a bug", effort: "1–3 hours", hours: 2, example: "Stripe webhook creates duplicate orders" },
      { key: "feature", name: "Small feature", effort: "3–8 hours", hours: 5, example: "Add CSV export to the admin table" },
      { key: "devops", name: "Deploy or CI/CD", effort: "2–6 hours", hours: 4, example: "Set up automatic deploys from GitHub" },
      { key: "integration", name: "Third-party integration", effort: "3–8 hours", hours: 5, example: "Add Google sign-in to existing login" },
      { key: "review", name: "Code or security review", effort: "2–4 hours", hours: 3, example: "Review our API before launch" },
      { key: "site", name: "Website or shop fix", effort: "1–3 hours", hours: 2, example: "Shopify checkout button not showing on mobile" },
    ],
  },
  {
    key: "accounting",
    name: "Accounting & Bookkeeping",
    pro: "Accountant",
    blurb: "Bookkeeping, VAT, tax returns, payroll and year-end",
    skills: ["Xero", "QuickBooks", "Sage", "FreeAgent", "Bookkeeping", "VAT returns", "Self Assessment", "Payroll", "Year-end accounts", "Management accounts"],
    tasks: [
      { key: "bookkeeping", name: "Bookkeeping catch-up", effort: "2–6 hours", hours: 4, example: "Reconcile 3 months of bank transactions in Xero" },
      { key: "vat", name: "VAT return", effort: "2–4 hours", hours: 3, example: "Prepare and file our quarterly VAT return" },
      { key: "self-assessment", name: "Self Assessment tax return", effort: "2–4 hours", hours: 3, example: "Complete my 2025/26 Self Assessment as a sole trader" },
      { key: "payroll", name: "Payroll setup", effort: "2–4 hours", hours: 3, example: "Set up payroll for our first two employees" },
      { key: "year-end", name: "Year-end review", effort: "4–8 hours", hours: 6, example: "Review our year-end accounts before filing" },
      { key: "accounts-software", name: "Accounting software setup", effort: "2–6 hours", hours: 4, example: "Move us from spreadsheets to Xero" },
    ],
  },
  {
    key: "finance",
    name: "Finance & Financial Planning",
    pro: "Finance professional",
    blurb: "Financial models, forecasts, budgets and investor reports (not regulated advice)",
    skills: ["Financial modelling", "Excel", "Google Sheets", "Cash-flow forecasting", "Budgeting", "Fundraising", "Investor reporting", "Pricing analysis"],
    tasks: [
      { key: "fin-model", name: "Financial model", effort: "4–8 hours", hours: 6, example: "3-year model for our seed round" },
      { key: "cashflow", name: "Cash-flow forecast", effort: "3–5 hours", hours: 4, example: "13-week cash-flow forecast" },
      { key: "budget", name: "Annual budget", effort: "3–6 hours", hours: 4, example: "Build next year's budget by department" },
      { key: "investor-report", name: "Investor update", effort: "2–4 hours", hours: 3, example: "Quarterly investor update with key metrics" },
      { key: "pricing", name: "Pricing analysis", effort: "3–6 hours", hours: 4, example: "Check whether our subscription prices cover costs" },
    ],
  },
  {
    key: "planning",
    name: "Business & Project Planning",
    pro: "Planner",
    blurb: "Business plans, project plans, processes and research",
    skills: ["Business plans", "Project management", "Notion", "Asana", "Jira", "Process mapping", "OKRs", "Market research"],
    tasks: [
      { key: "business-plan", name: "Business plan", effort: "6–10 hours", hours: 8, example: "Business plan for a bank loan application" },
      { key: "project-plan", name: "Project plan and timeline", effort: "3–5 hours", hours: 4, example: "Plan for moving our office in March" },
      { key: "process-docs", name: "Process documentation", effort: "3–6 hours", hours: 4, example: "Write up our customer onboarding process" },
      { key: "market-research", name: "Market research summary", effort: "4–6 hours", hours: 5, example: "Competitor overview for UK pet insurance" },
      { key: "tool-setup", name: "Planning tool setup", effort: "2–4 hours", hours: 3, example: "Set up our team in Notion with templates" },
    ],
  },
  {
    key: "events",
    name: "Events & Travel Planning",
    pro: "Event planner",
    blurb: "Offsites, venues, suppliers and travel itineraries",
    skills: ["Corporate events", "Venue sourcing", "Supplier booking", "Travel itineraries", "Budget tracking", "Offsites"],
    tasks: [
      { key: "offsite", name: "Plan a team offsite", effort: "4–8 hours", hours: 6, example: "2-day offsite for 20 people near London" },
      { key: "venue", name: "Venue shortlist", effort: "2–4 hours", hours: 3, example: "5 venues for a 100-person launch party" },
      { key: "travel", name: "Business travel itinerary", effort: "1–3 hours", hours: 2, example: "Itinerary for a 3-city sales trip" },
      { key: "run-of-show", name: "Event run-of-show", effort: "2–4 hours", hours: 3, example: "Minute-by-minute plan for our conference day" },
    ],
  },
  {
    key: "marketing",
    name: "Marketing & Content",
    pro: "Marketer",
    blurb: "SEO, ads, email campaigns, copy and analytics",
    skills: ["SEO", "Google Ads", "Meta Ads", "Email marketing", "Mailchimp", "Copywriting", "Social media", "Analytics"],
    tasks: [
      { key: "seo-audit", name: "SEO audit", effort: "3–5 hours", hours: 4, example: "Why isn't our site showing up on Google?" },
      { key: "ads", name: "Ad campaign setup", effort: "3–5 hours", hours: 4, example: "Set up our first Google Ads campaign" },
      { key: "email-campaign", name: "Email campaign", effort: "2–4 hours", hours: 3, example: "Black Friday email to our customer list" },
      { key: "copy", name: "Website copy", effort: "3–5 hours", hours: 4, example: "Rewrite our homepage and pricing page" },
      { key: "analytics", name: "Analytics setup", effort: "2–4 hours", hours: 3, example: "Set up Google Analytics conversion tracking" },
    ],
  },
  {
    key: "design",
    name: "Design & Presentations",
    pro: "Designer",
    blurb: "Pitch decks, brand kits, graphics and slides",
    skills: ["Figma", "Canva", "Brand design", "Pitch decks", "PowerPoint", "Illustrator", "UI design"],
    tasks: [
      { key: "pitch-deck", name: "Pitch deck design", effort: "4–6 hours", hours: 5, example: "Design our 12-slide investor deck" },
      { key: "brand-kit", name: "Logo and brand kit", effort: "5–8 hours", hours: 6, example: "Logo, colours and fonts for a new café" },
      { key: "social-graphics", name: "Social media graphics", effort: "2–4 hours", hours: 3, example: "10 Instagram templates in our brand" },
      { key: "slides-cleanup", name: "Presentation clean-up", effort: "1–3 hours", hours: 2, example: "Make our sales deck look professional" },
    ],
  },
  {
    key: "admin",
    name: "Admin & Operations",
    pro: "Operations professional",
    blurb: "Spreadsheets, CRMs, research and documentation",
    skills: ["Excel", "Google Sheets", "Data entry", "CRM setup", "HubSpot", "Research", "Documentation", "Inbox management"],
    tasks: [
      { key: "spreadsheet", name: "Spreadsheet clean-up", effort: "2–4 hours", hours: 3, example: "Merge and de-duplicate our customer lists" },
      { key: "crm", name: "CRM setup", effort: "3–5 hours", hours: 4, example: "Set up HubSpot and import our contacts" },
      { key: "research", name: "Research task", effort: "2–4 hours", hours: 3, example: "Find 50 UK suppliers of eco packaging" },
      { key: "sop", name: "Write a how-to guide (SOP)", effort: "3–5 hours", hours: 4, example: "Step-by-step guide for processing refunds" },
    ],
  },
];

/** Every task type, each tagged with its category. */
export const CATALOG: CatalogItem[] = FIELDS.flatMap((f) => f.tasks.map((t) => ({ ...t, field: f.key })));

/** Every skill across categories (a skill can appear in more than one, e.g. Excel). */
export const SKILLS: string[] = [...new Set(FIELDS.flatMap((f) => f.skills))];

/** Keeps only skills that are on the current list (skills can be renamed or retired over time). */
export function knownSkills(skills: string[]): string[] {
  return [...new Set(skills.filter((s) => SKILLS.includes(s)))];
}

export function catalogItem(key: string): CatalogItem | undefined {
  return CATALOG.find((c) => c.key === key);
}

export function field(key: string | undefined): Field | undefined {
  return FIELDS.find((f) => f.key === key);
}

/** The category a task type belongs to. */
export function fieldOfTask(taskKey: string): Field | undefined {
  return field(catalogItem(taskKey)?.field);
}

/** Categories a professional works in, worked out from their skills. */
export function fieldsForSkills(skills: string[]): Field[] {
  const set = new Set(skills);
  return FIELDS.filter((f) => f.skills.some((s) => set.has(s)));
}

export function formatUSD(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

/** Whole-dollar format, e.g. "$100". */
export function formatUSDShort(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(cents / 100);
}

export function parseStacks(s: string): string[] {
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}
