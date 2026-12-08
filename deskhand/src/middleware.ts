import { NextResponse, type NextRequest } from "next/server";

// CORS for the mobile API. Native iOS/Android apps don't need it; the Expo web
// preview (a different origin during development) does. Tighten ALLOWED_ORIGINS for production.
const ALLOWED_ORIGINS = (process.env.API_ALLOWED_ORIGINS ?? "*").split(",").map((s) => s.trim());

function corsHeaders(origin: string | null): Record<string, string> {
  const allow = ALLOWED_ORIGINS.includes("*") ? "*" : origin && ALLOWED_ORIGINS.includes(origin) ? origin : "";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
  };
}

export function middleware(req: NextRequest) {
  const headers = corsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new NextResponse(null, { status: 204, headers });
  const res = NextResponse.next();
  for (const [k, v] of Object.entries(headers)) res.headers.set(k, v);
  return res;
}

export const config = { matcher: "/api/v1/:path*" };
