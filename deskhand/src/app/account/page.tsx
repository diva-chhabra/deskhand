import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { requireUser } from "@/lib/session";
import { logout } from "../actions";
import { DeleteForm, NameForm, PasswordEmailButton, ResendButton } from "./AccountForms";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Your account</h1>

      <section className="card space-y-4 p-6">
        <NameForm name={user.name} />
        <div className="text-sm">
          <div><span className="text-muted">Email:</span> {user.email} {user.emailVerifiedAt ? <span className="ml-1 text-emerald-700">✓ confirmed</span> : <span className="ml-1 text-orange-700">not confirmed</span>}</div>
          <div><span className="text-muted">Account type:</span> {user.role === "DEVELOPER" ? "Developer" : "Client"}{isAdmin(user) ? " · Admin" : ""}</div>
          <div><span className="text-muted">Two-factor:</span> {user.totpEnabledAt ? <span className="text-emerald-700">On</span> : "Off"} · <Link href="/account/2fa" className="font-semibold">{user.totpEnabledAt ? "Manage" : "Set up"}</Link></div>
          <div><span className="text-muted">Sign-in:</span> {[user.passwordHash && "password", user.googleId && "Google"].filter(Boolean).join(" and ") || "none"}</div>
          {user.role === "DEVELOPER" && (
            <div><span className="text-muted">Profile status:</span> {user.devStatus === "APPROVED" ? "Approved, visible to clients" : user.devStatus === "PENDING" ? "Waiting for review" : "Not approved"}</div>
          )}
        </div>
        {!user.emailVerifiedAt && <ResendButton />}
        <div className="flex flex-wrap gap-3">
          {user.role === "DEVELOPER" && <Link href="/profile" className="btn-outline">Edit developer profile</Link>}
          <PasswordEmailButton email={user.email} hasPassword={!!user.passwordHash} />
        </div>
        <form action={logout}><button className="btn text-muted hover:bg-ground">Log out</button></form>
      </section>

      <section className="card space-y-3 border-red-200 p-6">
        <h2 className="text-lg font-semibold">Delete account</h2>
        <p className="text-sm text-muted">
          This removes your name, email, profile and sign-in details and logs you out everywhere. Past tasks and reviews stay, shown as
          "Deleted user", so other people's records still make sense. You can't delete your account while a task is in progress.
        </p>
        <DeleteForm hasPassword={!!user.passwordHash} />
      </section>
    </div>
  );
}
