import Link from "next/link";
import { verifyEmail } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const r = await verifyEmail(token ?? "");
  return (
    <div className="mx-auto max-w-md space-y-5">
      {r.ok ? (
        <>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Email confirmed</h1>
          <p>Thanks, {r.user.name.split(" ")[0]}. Your account is ready.</p>
          {r.user.role === "DEVELOPER" && r.user.devStatus === "PENDING" && (
            <p className="text-sm text-muted">We review every professional before clients can hire them. We'll email you when you're approved.</p>
          )}
          <Link href="/tasks" className="btn-primary">Go to Deskhand</Link>
        </>
      ) : (
        <>
          <h1 className="font-display text-3xl font-semibold tracking-tight">That link didn't work</h1>
          <p>{r.error}</p>
          <Link href="/account" className="btn-primary">Send a new link</Link>
        </>
      )}
    </div>
  );
}
