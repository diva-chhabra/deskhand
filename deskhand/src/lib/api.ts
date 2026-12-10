// Helpers for the mobile JSON API under /api/v1.
// The app sends `Authorization: Bearer <token>`, a session token from /api/v1/auth/login,
// /api/v1/auth/signup or Google sign-in. Tokens are checked against the sessions table.

import { NextResponse } from "next/server";
import type { User } from "@/db/schema";
import { userFromSessionToken } from "./auth";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function bearer(req: Request): string | undefined {
  const header = req.headers.get("authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice(7) : undefined;
}

export async function apiUser(req: Request): Promise<User | null> {
  return userFromSessionToken(bearer(req));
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
