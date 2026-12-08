import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "@/db/schema";

// Reuse one connection across hot reloads in development.
const g = globalThis as unknown as { libsql?: ReturnType<typeof createClient> };

const client =
  g.libsql ??
  createClient({
    url: process.env.DATABASE_URL ?? "file:./deskhand.db",
    authToken: process.env.DATABASE_AUTH_TOKEN, // only for hosted libsql (Turso)
  });
if (process.env.NODE_ENV !== "production") g.libsql = client;

export const db = drizzle(client, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
