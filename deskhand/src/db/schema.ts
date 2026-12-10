// Deskhand data model (Drizzle ORM, SQLite via libsql).
// Production: point DATABASE_URL at a Turso database, or port these tables to
// drizzle-orm/pg-core for Postgres. Statuses and roles are validated in src/lib/tasks.ts.

import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const ts = (name: string) => integer(name, { mode: "timestamp_ms" });
const createdAt = () => ts("created_at").notNull().default(sql`(unixepoch() * 1000)`);

export const users = sqliteTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: text("role", { enum: ["CLIENT", "DEVELOPER"] }).notNull(),
  stacks: text("stacks").notNull().default(""), // comma-separated, developers only
  headline: text("headline").notNull().default(""),
  bio: text("bio").notNull().default(""),
  hourlyRateCents: integer("hourly_rate_cents").notNull().default(0), // developers only
  yearsExperience: integer("years_experience").notNull().default(0),
  available: integer("available", { mode: "boolean" }).notNull().default(true),
  // Real accounts
  passwordHash: text("password_hash"), // null for Google-only accounts
  googleId: text("google_id"),
  emailVerifiedAt: ts("email_verified_at"),
  // Two-factor authentication (authenticator app). The secret is stored encrypted; see src/lib/totp.ts.
  totpSecret: text("totp_secret"),
  totpEnabledAt: ts("totp_enabled_at"), // null until the person has proved their app works
  totpLastStep: integer("totp_last_step"), // last accepted 30-second step, so a code can't be reused
  recoveryCodes: text("recovery_codes").notNull().default("[]"), // JSON list of hashed single-use backup codes
  // Developers stay hidden from clients until an admin approves them.
  devStatus: text("dev_status", { enum: ["PENDING", "APPROVED", "REJECTED"] }).notNull().default("PENDING"),
  deletedAt: ts("deleted_at"),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("users_google_id_uq").on(t.googleId)]);

/** Login sessions. Only a hash of the token is stored, so a database leak can't be used to log in. */
export const sessions = sqliteTable(
  "sessions",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** One-time tokens: email verification, password reset, the second-factor login step, and Google re-authentication. */
export const authTokens = sqliteTable(
  "auth_tokens",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id),
    kind: text("kind", { enum: ["VERIFY_EMAIL", "RESET_PASSWORD", "MFA_LOGIN", "REAUTH_GOOGLE"] }).notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: ts("expires_at").notNull(),
    usedAt: ts("used_at"),
    createdAt: createdAt(),
  },
  (t) => [index("auth_tokens_user_idx").on(t.userId)],
);

/** Failed logins, for slowing down password guessing. */
export const loginFailures = sqliteTable(
  "login_failures",
  {
    id: id(),
    key: text("key").notNull(), // normalised email
    createdAt: createdAt(),
  },
  (t) => [index("login_failures_key_idx").on(t.key, t.createdAt)],
);

export const tasks = sqliteTable(
  "tasks",
  {
    id: id(),
    title: text("title").notNull(),
    category: text("category").notNull(), // catalog key, see src/lib/catalog.ts
    description: text("description").notNull(),
    acceptance: text("acceptance").notNull(), // what "done" means
    stacks: text("stacks").notNull(), // comma-separated
    estimatedHours: integer("estimated_hours").notNull().default(2),
    budgetCents: integer("budget_cents"), // optional cap the client is happy to pay
    priceCents: integer("price_cents").notNull().default(0), // set when a developer is hired: rate x hours
    hourlyRateCents: integer("hourly_rate_cents"), // the hired developer's rate at hiring time
    status: text("status").notNull().default("OPEN"), // see TASK_STATUSES
    prUrl: text("pr_url"),
    revisionsUsed: integer("revisions_used").notNull().default(0),
    dueAt: ts("due_at"),
    offeredAt: ts("offered_at"),
    claimedAt: ts("claimed_at"),
    submittedAt: ts("submitted_at"),
    closedAt: ts("closed_at"),
    createdAt: createdAt(),
    updatedAt: ts("updated_at").notNull().default(sql`(unixepoch() * 1000)`).$onUpdateFn(() => new Date()),
    clientId: text("client_id").notNull().references(() => users.id),
    developerId: text("developer_id").references(() => users.id),
  },
  (t) => [index("tasks_status_idx").on(t.status), index("tasks_client_idx").on(t.clientId), index("tasks_dev_idx").on(t.developerId)],
);

export const payments = sqliteTable("payments", {
  id: id(),
  taskId: text("task_id").notNull().unique().references(() => tasks.id),
  priceCents: integer("price_cents").notNull(),
  clientFeeCents: integer("client_fee_cents").notNull(),
  developerFeeCents: integer("developer_fee_cents").notNull(),
  status: text("status", { enum: ["HELD", "RELEASED", "REFUNDED"] }).notNull(),
  provider: text("provider").notNull().default("mock"), // "mock" | "stripe"
  providerRef: text("provider_ref"), // e.g. Stripe PaymentIntent id
  createdAt: createdAt(),
});

export const messages = sqliteTable(
  "messages",
  {
    id: id(),
    taskId: text("task_id").notNull().references(() => tasks.id),
    authorId: text("author_id").references(() => users.id),
    system: integer("system", { mode: "boolean" }).notNull().default(false), // status notes posted by Deskhand
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("messages_task_idx").on(t.taskId, t.createdAt)],
);

export const reviews = sqliteTable(
  "reviews",
  {
    id: id(),
    taskId: text("task_id").notNull().references(() => tasks.id),
    authorId: text("author_id").notNull().references(() => users.id),
    targetId: text("target_id").notNull().references(() => users.id),
    rating: integer("rating").notNull(),
    body: text("body").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("reviews_task_author_uq").on(t.taskId, t.authorId)],
);

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  client: one(users, { fields: [tasks.clientId], references: [users.id], relationName: "client" }),
  developer: one(users, { fields: [tasks.developerId], references: [users.id], relationName: "developer" }),
  payment: one(payments, { fields: [tasks.id], references: [payments.taskId] }),
  messages: many(messages),
  reviews: many(reviews),
}));

export const usersRelations = relations(users, ({ many }) => ({
  postedTasks: many(tasks, { relationName: "client" }),
  claimedTasks: many(tasks, { relationName: "developer" }),
  reviewsReceived: many(reviews, { relationName: "target" }),
  reviewsWritten: many(reviews, { relationName: "author" }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  task: one(tasks, { fields: [payments.taskId], references: [tasks.id] }),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  task: one(tasks, { fields: [messages.taskId], references: [tasks.id] }),
  author: one(users, { fields: [messages.authorId], references: [users.id] }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  task: one(tasks, { fields: [reviews.taskId], references: [tasks.id] }),
  author: one(users, { fields: [reviews.authorId], references: [users.id], relationName: "author" }),
  target: one(users, { fields: [reviews.targetId], references: [users.id], relationName: "target" }),
}));

export type User = typeof users.$inferSelect;
export type Task = typeof tasks.$inferSelect;
