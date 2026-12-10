// DEMO DATA ONLY. Wipes the database and fills it with fake developers, reviews and tasks.
// Run with `npm run db:demo`. Refuses to touch an online (libsql://) database unless you add --force.
// All demo accounts use the password: demo-pass-2026
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "../src/db/schema";
import { messages, payments, reviews, tasks, users } from "../src/db/schema";
import { field } from "../src/lib/catalog";
import { hashPassword } from "../src/lib/crypto";
import { computeFees } from "../src/lib/tasks";

const url = process.env.DATABASE_URL ?? "file:./deskhand.db";
if (url.startsWith("libsql://") && !process.argv.includes("--force")) {
  console.error("Refusing to wipe an online database. This command deletes everything. Add --force if you really mean it.");
  process.exit(1);
}
const DEMO_PASSWORD = "demo-pass-2026";
const passwordHash = await hashPassword(DEMO_PASSWORD);
const verified = new Date();

const client = createClient({ url: process.env.DATABASE_URL ?? "file:./deskhand.db", authToken: process.env.DATABASE_AUTH_TOKEN });
const db = drizzle(client, { schema });
const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000);
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000);

await db.delete(schema.sessions);
await db.delete(schema.authTokens);
await db.delete(schema.loginFailures);
await db.delete(reviews);
await db.delete(messages);
await db.delete(payments);
await db.delete(tasks);
await db.delete(users);

type Dev = { field: string; email: string; name: string; headline: string; rate: number; years: number; stacks: string; bio: string; ratings: number[] };

const DEVS: Dev[] = [
  {
    field: "dev", email: "maya@demo.dev", name: "Maya Rodríguez", headline: "Senior full-stack", rate: 90, years: 9,
    stacks: "Next.js,Node,TypeScript,Postgres,Stripe,Vercel,Auth.js",
    bio: "I fix the things that keep startups up at night: payments, auth and flaky deploys. Ex-fintech, now freelance from Lisbon. I write a test for every bug I fix.",
    ratings: [5, 5, 5, 4, 5],
  },
  {
    field: "dev", email: "lucas@demo.dev", name: "Lucas Ferreira", headline: "Payments and integrations", rate: 110, years: 12,
    stacks: "Node,Stripe,TypeScript,Postgres,Auth.js",
    bio: "Twelve years building billing systems. Stripe Connect, webhooks, subscriptions, tax. If money moves through it, I've probably debugged it.",
    ratings: [5, 5, 5, 5],
  },
  {
    field: "dev", email: "priya@demo.dev", name: "Priya Nair", headline: "Frontend specialist", rate: 70, years: 5,
    stacks: "React,Next.js,TypeScript,Vercel",
    bio: "React and Next.js performance, accessibility and pixel-perfect UI. Happy to pair live if you want to learn along the way.",
    ratings: [5, 5, 4, 5, 5, 5],
  },
  {
    field: "dev", email: "tom@demo.dev", name: "Tom Becker", headline: "Full-stack developer", rate: 40, years: 2,
    stacks: "Next.js,React,Node,Prisma",
    bio: "Newer to Deskhand, passed the Next.js trial task. Fast replies and fair prices while I build up reviews.",
    ratings: [],
  },
  {
    field: "dev", email: "sam@demo.dev", name: "Sam Okafor", headline: "Backend and DevOps", rate: 75, years: 7,
    stacks: "Python,Django,AWS,Docker,Postgres",
    bio: "Django APIs, Postgres tuning and getting things into containers on AWS without drama.",
    ratings: [5, 4, 5],
  },
  {
    field: "dev", email: "aisha@demo.dev", name: "Aisha Bello", headline: "DevOps and cloud", rate: 95, years: 10,
    stacks: "AWS,Docker,Vercel,Node",
    bio: "CI/CD, infrastructure as code and cost cutting. I leave every pipeline documented.",
    ratings: [5, 5],
  },
  {
    field: "dev", email: "hana@demo.dev", name: "Hana Kim", headline: "Rails and Postgres", rate: 65, years: 6,
    stacks: "Rails,Postgres,Docker,AWS",
    bio: "Rails upgrades, slow queries and background jobs.",
    ratings: [4, 5, 4],
  },
];

// Professionals outside software.
DEVS.push(
  { field: "accounting", email: "olivia@demo.dev", name: "Olivia Bennett", headline: "Chartered accountant (ACCA)", rate: 65, years: 11,
    stacks: "Xero,Bookkeeping,VAT returns,Self Assessment,Payroll", bio: "I look after small businesses and sole traders: clean books, VAT on time, no surprises at year-end.", ratings: [5, 5, 4, 5, 5] },
  { field: "accounting", email: "daniel@demo.dev", name: "Daniel Okoro", headline: "Bookkeeper", rate: 40, years: 5,
    stacks: "QuickBooks,Xero,Bookkeeping,Management accounts", bio: "Fast, tidy bookkeeping catch-ups and monthly management accounts.", ratings: [5, 4, 5] },
  { field: "accounting", email: "fatima@demo.dev", name: "Fatima Rahman", headline: "Tax specialist (ICAEW)", rate: 85, years: 14,
    stacks: "Self Assessment,VAT returns,Year-end accounts,Sage", bio: "Personal and small-company tax. I explain everything in plain English.", ratings: [5, 5, 5] },
  { field: "finance", email: "benclarke@demo.dev", name: "Ben Clarke", headline: "Startup CFO", rate: 110, years: 15,
    stacks: "Financial modelling,Excel,Cash-flow forecasting,Fundraising,Investor reporting", bio: "Former finance director at two venture-backed startups. Models that investors trust.", ratings: [5, 5, 4, 5] },
  { field: "finance", email: "mei@demo.dev", name: "Mei Lin", headline: "FP&A analyst", rate: 60, years: 6,
    stacks: "Excel,Google Sheets,Budgeting,Pricing analysis,Cash-flow forecasting", bio: "Budgets, forecasts and pricing checks in spreadsheets you can actually maintain.", ratings: [5, 4] },
  { field: "planning", email: "grace@demo.dev", name: "Grace Adeyemi", headline: "Project manager (PRINCE2)", rate: 70, years: 9,
    stacks: "Project management,Asana,Jira,Process mapping,OKRs", bio: "I turn messy plans into clear timelines, owners and checklists.", ratings: [5, 5, 5] },
  { field: "planning", email: "leo@demo.dev", name: "Leo Martins", headline: "Business plan writer", rate: 55, years: 7,
    stacks: "Business plans,Market research,Notion", bio: "Business plans for bank loans, grants and investors, backed by real market research.", ratings: [4, 5, 5] },
  { field: "events", email: "sophie@demo.dev", name: "Sophie Turner", headline: "Corporate event planner", rate: 50, years: 8,
    stacks: "Corporate events,Venue sourcing,Supplier booking,Offsites,Budget tracking", bio: "Offsites, launches and conferences across the UK, on time and on budget.", ratings: [5, 5, 4, 5] },
  { field: "marketing", email: "jack@demo.dev", name: "Jack Wilson", headline: "SEO and paid ads", rate: 65, years: 7,
    stacks: "SEO,Google Ads,Meta Ads,Analytics", bio: "Getting small businesses found on Google, and making every ad pound count.", ratings: [5, 4, 5] },
  { field: "marketing", email: "amara@demo.dev", name: "Amara Nwosu", headline: "Copywriter", rate: 55, years: 6,
    stacks: "Copywriting,Email marketing,Mailchimp,Social media", bio: "Website copy and emails that sound like you, just sharper.", ratings: [5, 5] },
  { field: "design", email: "elena@demo.dev", name: "Elena Rossi", headline: "Brand and pitch deck designer", rate: 60, years: 8,
    stacks: "Figma,Canva,Brand design,Pitch decks,PowerPoint", bio: "Decks that raise money and brands that look established from day one.", ratings: [5, 5, 5, 4] },
  { field: "admin", email: "ryan@demo.dev", name: "Ryan Patel", headline: "Operations assistant", rate: 35, years: 4,
    stacks: "Excel,Google Sheets,Data entry,CRM setup,HubSpot,Research", bio: "Spreadsheets, CRMs and research done carefully and quickly.", ratings: [5, 4, 5] },
);

const REVIEW_TEXT: Record<number, string[]> = {
  5: [
    "Understood exactly what we needed and explained everything clearly.",
    "Exactly what we asked for, delivered early with great notes.",
    "Fast, communicative and the result just worked. Will hire again.",
    "Went beyond the brief and spotted a problem we hadn't noticed.",
  ],
  4: ["Good work, needed one round of changes but responded quickly.", "Solid result. Took a little longer than estimated."],
};

const [jordan] = await db.insert(users).values({ email: "client@demo.dev", name: "Jordan Lee", role: "CLIENT", passwordHash, emailVerifiedAt: verified }).returning();
const pastClients = await db
  .insert(users)
  .values([
    { email: "ana@demo.dev", name: "Ana Costa", role: "CLIENT", passwordHash, emailVerifiedAt: verified },
    { email: "ben@demo.dev", name: "Ben Walsh", role: "CLIENT", passwordHash, emailVerifiedAt: verified },
    { email: "chloe@demo.dev", name: "Chloe Martin", role: "CLIENT", passwordHash, emailVerifiedAt: verified },
  ])
  .returning();

const devIds: Record<string, string> = {};
let n = 0;
for (const d of DEVS) {
  const [u] = await db
    .insert(users)
    .values({
      email: d.email, name: d.name, role: "DEVELOPER", stacks: d.stacks, headline: d.headline, bio: d.bio,
      hourlyRateCents: d.rate * 100, yearsExperience: d.years, passwordHash, emailVerifiedAt: verified, devStatus: "APPROVED",
    })
    .returning();
  devIds[d.email] = u.id;
  // Past approved work, each with a client review.
  const types = field(d.field)!.tasks;
  for (const [i, rating] of d.ratings.entries()) {
    const kind = types[(n + i) % types.length];
    const [category, title] = [kind.key, kind.example];
    const hours = 2 + ((n + i) % 3);
    const priceCents = d.rate * 100 * hours;
    const by = pastClients[(n + i) % pastClients.length];
    const when = daysAgo(10 + i * 9 + n);
    const [t] = await db
      .insert(tasks)
      .values({
        title, category, description: "Completed task (demo history).", acceptance: "Done.", stacks: d.stacks.split(",").slice(0, 2).join(","),
        estimatedHours: hours, priceCents, hourlyRateCents: d.rate * 100, status: "APPROVED", prUrl: "https://github.com/demo/app/pull/1",
        clientId: by.id, developerId: u.id, createdAt: when, updatedAt: when, closedAt: when,
      })
      .returning();
    const fees = computeFees(priceCents);
    await db.insert(payments).values({ taskId: t.id, priceCents, clientFeeCents: fees.clientFeeCents, developerFeeCents: fees.developerFeeCents, status: "RELEASED" });
    const texts = REVIEW_TEXT[rating] ?? REVIEW_TEXT[4];
    await db.insert(reviews).values({ taskId: t.id, authorId: by.id, targetId: u.id, rating, body: texts[(n + i) % texts.length], createdAt: when });
  }
  n++;
}

// Jordan's open brief: the client still has to choose a developer.
const [open] = await db
  .insert(tasks)
  .values({
    title: "Stripe webhook retries create duplicate orders",
    category: "bug", stacks: "Next.js,Stripe,Postgres", estimatedHours: 3, budgetCents: 40000,
    description: "Stripe retries checkout.session.completed and we create a second order each time.",
    acceptance: "Duplicate events are ignored, a test covers it, CI passes.",
    clientId: jordan.id, createdAt: hoursAgo(1), updatedAt: hoursAgo(1), dueAt: new Date(Date.now() + 2 * 86400_000),
  })
  .returning();
await db.insert(messages).values({ taskId: open.id, system: true, body: "Jordan Lee posted the task.", createdAt: hoursAgo(1) });

// Jordan's accounting brief: shows accountants being recommended.
const [vat] = await db
  .insert(tasks)
  .values({
    title: "Quarterly VAT return for my café",
    category: "vat", stacks: "VAT returns,Xero", estimatedHours: 3,
    description: "I run a small café and use Xero. I need my October to December VAT return prepared and filed.",
    acceptance: "Return filed with HMRC and I have the confirmation and a short summary of what I owe.",
    clientId: jordan.id, createdAt: hoursAgo(2), updatedAt: hoursAgo(2), dueAt: new Date(Date.now() + 5 * 86400_000),
  })
  .returning();
await db.insert(messages).values({ taskId: vat.id, system: true, body: "Jordan Lee posted the task.", createdAt: hoursAgo(2) });

// Jordan's task with Priya: work waiting for review.
const priya = devIds["priya@demo.dev"];
const prPrice = 7000 * 4;
const [sub] = await db
  .insert(tasks)
  .values({
    title: "Dashboard chart flickers on resize",
    category: "bug", stacks: "React,TypeScript", estimatedHours: 4, priceCents: prPrice, hourlyRateCents: 7000, status: "SUBMITTED",
    description: "The revenue chart re-renders and flickers whenever the window is resized.",
    acceptance: "No flicker on resize in Chrome and Safari; no layout shift.",
    prUrl: "https://github.com/acme/dashboard/pull/88", clientId: jordan.id, developerId: priya,
    offeredAt: hoursAgo(30), claimedAt: hoursAgo(29), submittedAt: hoursAgo(2), createdAt: hoursAgo(31), updatedAt: hoursAgo(2),
  })
  .returning();
const f = computeFees(prPrice);
await db.insert(payments).values({ taskId: sub.id, priceCents: prPrice, clientFeeCents: f.clientFeeCents, developerFeeCents: f.developerFeeCents, status: "HELD" });
await db.insert(messages).values([
  { taskId: sub.id, system: true, body: "Jordan Lee posted the task.", createdAt: hoursAgo(31) },
  { taskId: sub.id, system: true, body: "Jordan Lee hired a developer; escrow funded (Priya Nair).", createdAt: hoursAgo(30) },
  { taskId: sub.id, system: true, body: "Priya Nair accepted the task.", createdAt: hoursAgo(29) },
  { taskId: sub.id, authorId: priya, body: "The chart was re-mounting on every resize. I memoised it and debounced the observer. Notes are in the PR.", createdAt: hoursAgo(2.1) },
  { taskId: sub.id, system: true, body: "Priya Nair submitted the finished work.", createdAt: hoursAgo(2) },
]);

console.log(`Seeded ${DEVS.length} professionals across categories, with review history.`);
console.log("Log in as client@demo.dev (client) or any of: " + DEVS.map((d) => d.email).join(", "));
console.log(`Password for every demo account: ${DEMO_PASSWORD}`);
client.close();
