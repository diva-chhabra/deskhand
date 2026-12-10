import Link from "next/link";
import { requireUser } from "@/lib/session";
import { DevLink } from "@/components/auth-ui";
import { ResendButton } from "../account/AccountForms";

export default async function CheckEmailPage({ searchParams }: { searchParams: Promise<{ dev?: string }> }) {
  const user = await requireUser();
  const { dev } = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-5">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Check your email</h1>
      <p>We sent a confirmation link to <strong>{user.email}</strong>. Click it to finish setting up your account.</p>
      <DevLink href={dev} label="open the confirmation link" />
      <p className="text-sm text-muted">Can't find it? Check spam, or send it again.</p>
      <div className="flex flex-wrap gap-3">
        <ResendButton />
        <Link href="/tasks" className="btn-outline">Continue for now</Link>
      </div>
    </div>
  );
}
