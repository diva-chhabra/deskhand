import Link from "next/link";
import { redirect } from "next/navigation";
import { mfaChallengeValid } from "@/lib/auth";
import { getMfaToken } from "@/lib/session";
import { TwoFactorLoginForm } from "./TwoFactorLoginForm";

export const dynamic = "force-dynamic";

export default async function TwoFactorLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (!(await mfaChallengeValid(await getMfaToken()))) redirect("/login?error=" + encodeURIComponent("That sign-in took too long. Log in again."));
  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Enter your code</h1>
        <p className="text-sm text-muted">Open your authenticator app and type the 6-digit code for Deskhand. Lost your phone? Use one of your backup codes instead.</p>
      </div>
      <TwoFactorLoginForm next={next} />
      <p className="text-sm text-muted"><Link href="/login">Start again</Link></p>
    </div>
  );
}
