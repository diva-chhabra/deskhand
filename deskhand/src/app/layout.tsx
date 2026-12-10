import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "./actions";
import { isAdmin, needsTwoFactor } from "@/lib/auth";
import { parseStacks } from "@/lib/catalog";
import { getCurrentUser } from "@/lib/session";
import { config } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: "Deskhand: small professional tasks, done by experts you choose",
  description: "Accountants, developers, planners, marketers and more. Describe a task, see who we recommend, and hire who you want.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@500&display=swap"
        />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <header className="border-b border-line bg-white">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent font-mono text-sm text-white">&gt;_</span>
              <span className="font-display text-xl font-bold tracking-tight">Deskhand</span>
            </Link>
            <nav className="flex items-center gap-2 text-sm">
              {user ? (
                <>
                  <Link href="/tasks" className="btn text-ink hover:bg-ground">
                    {user.role === "DEVELOPER" ? "Your work" : "My tasks"}
                  </Link>
                  <Link href={user.role === "DEVELOPER" ? "/profile" : "/pros"} className="btn text-ink hover:bg-ground">
                    {user.role === "DEVELOPER" ? "Profile" : "Professionals"}
                  </Link>
                  {user.role === "CLIENT" && (
                    <Link href="/tasks/new" className="btn-primary">Post a task</Link>
                  )}
                  {isAdmin(user) && <Link href="/admin" className="btn text-ink hover:bg-ground">Admin</Link>}
                  <Link href="/account" className="btn text-muted hover:bg-ground" title={user.email}>Account</Link>
                  <form action={logout}>
                    <button className="btn text-muted hover:bg-ground">Log out</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login" className="btn text-ink hover:bg-ground">Log in</Link>
                  <Link href="/signup" className="btn-dark">Sign up</Link>
                </>
              )}
            </nav>
          </div>
        </header>
        {user && config.requireEmailVerification && !user.emailVerifiedAt && (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-center text-sm">
            Confirm your email to post tasks, hire and accept work. <Link href="/account" className="font-semibold">Resend the link</Link>
          </div>
        )}
        {user && user.emailVerifiedAt && needsTwoFactor(user) && (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-center text-sm">
            Turn on two-factor authentication to post tasks, hire and accept work. <Link href="/account/2fa" className="font-semibold">Set it up</Link>
          </div>
        )}
        {user?.role === "DEVELOPER" && user.emailVerifiedAt && (user.hourlyRateCents === 0 || parseStacks(user.stacks).length === 0) && (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-center text-sm">
            Add your hourly rate and skills so we can review your profile. <Link href="/profile" className="font-semibold">Finish your profile</Link>
          </div>
        )}
        {user?.role === "DEVELOPER" && user.emailVerifiedAt && user.hourlyRateCents > 0 && user.devStatus === "PENDING" && (
          <div className="border-b border-accent-soft bg-accent-soft px-5 py-2.5 text-center text-sm">
            Your professional profile is waiting for review. Clients can't hire you until it's approved; we'll email you.
          </div>
        )}
        <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
        <footer className="mx-auto max-w-5xl px-5 pb-10 text-sm text-muted">
          <div className="flex flex-wrap gap-4 border-t border-line pt-6">
            <span>Deskhand beta: payments are simulated, no real money moves yet.</span>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
