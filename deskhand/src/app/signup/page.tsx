import Link from "next/link";
import { redirect } from "next/navigation";
import { FIELDS } from "@/lib/catalog";
import { googleEnabled } from "@/lib/config";
import { getCurrentUser } from "@/lib/session";
import { SignUpForm } from "./SignUpForm";

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  if (await getCurrentUser()) redirect("/login");
  const { role } = await searchParams;
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Create your account</h1>
        <p className="text-sm text-muted">Already have one? <Link href="/login" className="font-semibold">Log in</Link></p>
      </div>
      <SignUpForm defaultRole={role === "DEVELOPER" ? "DEVELOPER" : "CLIENT"} fields={FIELDS.map((f) => ({ key: f.key, name: f.name, skills: f.skills }))} google={googleEnabled()} />
    </div>
  );
}
