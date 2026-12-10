import { redirect } from "next/navigation";

// Old address (before categories): send people to the new one.
export default async function OldDeveloperPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/pros/${(await params).id}`);
}
