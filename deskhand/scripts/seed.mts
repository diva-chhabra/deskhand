// Demo data: developers with rates, bios and review history; a demo client with one task
// waiting for a developer to be chosen and one PR waiting for review.
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "../src/db/schema";
import { messages, payments, reviews, tasks, users } from "../src/db/schema";
import { computeFees } from "../src/lib/tasks";

const client = createClient({ url: process.env.DATABASE_URL ?? "file:./deskhand.db", authToken: process.env.DATABASE_AUTH_TOKEN });
const db = drizzle(client, { schema });
const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000);
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000);

await db.delete(reviews);
await db.delete(messages);
await db.delete(payments);
await db.delete(tasks);
await db.delete(users);

type Dev = { email: string; name: string; headline: string; rate: number; years: number; stacks: string; bio: string; ratings: number[] };

const DEVS: Dev[] = [
  {
    email: "maya@demo.dev", name: "Maya Rodríguez", headline: "Senior full-stack", rate: 90, years: 9,
    stacks: "Next.js,Node,TypeScript,Postgres,Stripe,Vercel,Auth.js",
    bio: "I fix the things that keep startups up at night: payments, auth and flaky deploys. Ex-fintech, now freelance from Lisbon. I write a test for every bug I fix.",
    ratings: [5, 5, 5, 4, 5],
  },
  {
    email: "lucas@demo.dev", name: "Lucas Ferreira", headline: "Payments and integrations", rate: 110, years: 12,
    stacks: "Node,Stripe,TypeScript,Postgres,Auth.js",
    bio: "Twelve years building billing systems. Stripe Connect, webhooks, subscriptions, tax. If money moves through it, I've probably debugged it.",
    ratings: [5, 5, 5, 5],
  },
  {
    email: "priya@demo.dev", name: "Priya Nair", headline: "Frontend specialist", rate: 70, years: 5,
    stacks: "React,Next.js,TypeScript,Vercel",
    bio: "React and Next.js performance, accessibility and pixel-perfect UI. Happy to pair live if you want to learn along the way.",
    ratings: [5, 5, 4, 5, 5, 5],
  },
  {
    email: "tom@demo.dev", name: "Tom Becker", headline: "Full-stack developer", rate: 40, years: 2,
    stacks: "Next.js,React,Node,Prisma",
    bio: "Newer to Deskhand, passed the Next.js trial task. Fast replies and fair prices while I build up reviews.",
    ratings: [],
  },
  {
    email: "sam@demo.dev", name: "Sam Okafor", headline: "Backend and DevOps", rate: 75, years: 7,
    stacks: "Python,Django,AWS,Docker,Postgres",
    bio: "Django APIs, Postgres tuning and getting things into containers on AWS without drama.",
    ratings: [5, 4, 5],
  },
  {
    email: "aisha@demo.dev", name: "Aisha Bello", headline: "DevOps and cloud", rate: 95, years: 10,
    stacks: "AWS,Docker,Vercel,Node",
    bio: "CI/CD, infrastructure as code and cost cutting. I leave every pipeline documented.",
    ratings: [5, 5],
  },
  {
    email: "hana@demo.dev", name: "Hana Kim", headline: "Rails and Postgres", rate: 65, years: 6,
    stacks: "Rails,Postgres,Docker,AWS",
    bio: "Rails upgrades, slow queries and background jobs.",
    ratings: [4, 5, 4],
  },
];

const REVIEW_TEXT: Record<number, string[]> = {
  5: [
    "Found the root cause in under an hour and explained it clearly. Added a test without being asked.",
    "Exactly what we needed. Clean PR, great notes, merged the same day.",
    "Fast, communicative and the fix just worked. Will hire again.",
    "Went beyond the brief and spotted a second bug we hadn't noticed.",
  ],
  4: ["Good work, needed one round of changes but responded quickly.", "Solid fix. Took a little longer than estimated."],
};
const PAST_TITLES = [
  ["bug", "Fix login redirect loop on Safari"],
  ["integration", "Add Stripe customer portal"],
  ["devops", "Set up GitHub Actions with preview deploys"],
  ["feature", "CSV export for the admin table"],
  ["review", "Security review before launch"],
  ["bug", "Webhook handler times out under load"],
];

const [jordan] = await db.insert(users).values({ email: "client@demo.dev", name: "Jordan Lee", role: "CLIENT" }).returning();
const pastClients = await db
  .insert(users)
  .values([
    { email: "ana@demo.dev", name: "Ana Costa", role: "CLIENT" },
    { email: "ben@demo.dev", name: "Ben Walsh", role: "CLIENT" },
    { email: "chloe@demo.dev", name: "Chloe Martin", role: "CLIENT" },
  ])
  .returning();

const devIds: Record<string, string> = {};
let n = 0;
for (const d of DEVS) {
  const [u] = await db
    .insert(users)
    .values({ email: d.email, name: d.name, role: "DEVELOPER", stacks: d.stacks, headline: d.headline, bio: d.bio, hourlyRateCents: d.rate * 100, yearsExperience: d.years })
    .returning();
  devIds[d.email] = u.id;
  // Past approved work, each with a client review.
  for (const [i, rating] of d.ratings.entries()) {
    const [category, title] = PAST_TITLES[(n + i) % PAST_TITLES.length];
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

// Jordan's task with Priya: PR waiting for review.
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
  { taskId: sub.id, system: true, body: "Priya Nair submitted a pull request.", createdAt: hoursAgo(2) },
]);

console.log(`Seeded ${DEVS.length} developers with review history.`);
console.log("Log in as client@demo.dev (client) or any of: " + DEVS.map((d) => d.email).join(", "));
client.close();
