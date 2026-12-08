import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "./actions";
import { getCurrentUser } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = {
  title: "Deskhand: small dev tasks, done as pull requests",
  description: "Describe a coding task, see the developer we recommend and everyone else who can do it, and hire who you want.",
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
                  <Link href={user.role === "DEVELOPER" ? "/profile" : "/developers"} className="btn text-ink hover:bg-ground">
                    {user.role === "DEVELOPER" ? "Profile" : "Developers"}
                  </Link>
                  {user.role === "CLIENT" && (
                    <Link href="/tasks/new" className="btn-primary">Post a task</Link>
                  )}
                  <form action={logout}>
                    <button className="btn text-muted hover:bg-ground" title={user.email}>Log out</button>
                  </form>
                </>
              ) : (
                <Link href="/login" className="btn-dark">Log in</Link>
              )}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
      </body>
    </html>
  );
}
