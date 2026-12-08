import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  if (await getCurrentUser()) redirect("/tasks");
  const { role } = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Log in or sign up</h1>
        <p className="text-sm text-muted">
          Demo login: enter any email. The same email logs you back in. Seeded accounts: client@demo.dev and
          maya@demo.dev.
        </p>
      </div>
      <LoginForm defaultRole={role === "DEVELOPER" ? "DEVELOPER" : "CLIENT"} />
    </div>
  );
}
