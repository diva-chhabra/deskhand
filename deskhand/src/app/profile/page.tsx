import { redirect } from "next/navigation";
import { STACKS, parseStacks } from "@/lib/catalog";
import { requireUser } from "@/lib/session";
import { ProfileForm } from "./ProfileForm";

export default async function ProfilePage() {
  const user = await requireUser();
  if (user.role !== "DEVELOPER") redirect("/tasks");
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Your profile</h1>
      <p className="text-muted">Clients see this when choosing who to hire.</p>
      <ProfileForm
        stackOptions={[...STACKS]}
        initial={{ id: user.id, headline: user.headline, bio: user.bio, hourlyRate: user.hourlyRateCents / 100, stacks: parseStacks(user.stacks), available: user.available }}
      />
    </div>
  );
}
