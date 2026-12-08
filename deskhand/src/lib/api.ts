// Helpers for the mobile JSON API under /api/v1.
// The app sends `Authorization: Bearer <token>`; the token is the same signed value
// the website keeps in its cookie (see session.ts).

import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { users, type User } from "@/db/schema";
import { db } from "./db";
import { decodeSession } from "./session";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function apiUser(req: Request): Promise<User | null> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : undefined;
  const userId = decodeSession(token);
  if (!userId) return null;
  return (await db.query.users.findFirst({ where: eq(users.id, userId) })) ?? null;
}

/** Wraps a handler that needs a signed-in user. */
export function authed<C>(handler: (req: Request, user: User, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    const user = await apiUser(req);
    if (!user) return error("Sign in again.", 401);
    return handler(req, user, ctx);
  };
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
