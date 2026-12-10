import { redirect } from "next/navigation";
import { FIELDS, parseStacks } from "@/lib/catalog";
import { requireUser } from "@/lib/session";
import { ProfileForm } from "./ProfileForm";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const user = await requireUser();
  const { welcome } = await searchParams;
  if (user.role !== "DEVELOPER") redirect("/tasks");
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Your profile</h1>
      {welcome && <p className="rounded-lg bg-accent-soft px-4 py-3">Welcome! Add your rate and skills below. We review every professional before clients can hire them.</p>}
      <p className="text-muted">
        Clients see this when choosing who to hire. Status:{" "}
        <strong>{user.devStatus === "APPROVED" ? "approved, visible to clients" : user.devStatus === "PENDING" ? "waiting for review" : "not approved"}</strong>
      </p>
      <ProfileForm
        fields={FIELDS.map((f) => ({ key: f.key, name: f.name, skills: f.skills }))}
        initial={{ id: user.id, headline: user.headline, bio: user.bio, hourlyRate: user.hourlyRateCents / 100, stacks: parseStacks(user.stacks), available: user.available }}
      />
    </div>
  );
}
