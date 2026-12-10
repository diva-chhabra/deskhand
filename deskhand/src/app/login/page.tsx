import Link from "next/link";
import { googleEnabled } from "@/lib/config";
import { getCurrentUser } from "@/lib/session";
import { logout } from "../actions";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  const user = await getCurrentUser();
  if (user) {
    // Say who's logged in instead of silently redirecting (avoids "I logged in as a developer but see the client page").
    return (
      <div className="mx-auto max-w-md space-y-4">
        <h1 className="font-display text-3xl font-semibold tracking-tight">You're already logged in</h1>
        <p>
          You're logged in as <strong>{user.name}</strong> ({user.email}), a <strong>{user.role === "DEVELOPER" ? "developer" : "client"}</strong> account.
          To use a different account, log out first.
        </p>
        <div className="flex gap-3">
          <Link href="/tasks" className="btn-primary">Continue as {user.name.split(" ")[0]}</Link>
          <form action={logout}><button className="btn-outline">Log out</button></form>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Log in</h1>
        <p className="text-sm text-muted">
          New to Deskhand? <Link href="/signup" className="font-semibold">Create an account</Link>
        </p>
      </div>
      <LoginForm google={googleEnabled()} error={error === "google-off" ? "Google sign-in isn't set up yet." : error} next={next} />
    </div>
  );
}
