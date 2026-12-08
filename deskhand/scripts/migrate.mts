// Applies SQL migrations in ./drizzle to DATABASE_URL.
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

const client = createClient({ url: process.env.DATABASE_URL ?? "file:./deskhand.db", authToken: process.env.DATABASE_AUTH_TOKEN });
await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
console.log("Migrations applied.");
client.close();
