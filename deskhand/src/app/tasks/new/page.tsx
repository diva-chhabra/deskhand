import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { PostTaskForm } from "./PostTaskForm";

export default async function NewTaskPage({ searchParams }: { searchParams: Promise<{ field?: string; category?: string }> }) {
  const user = await requireUser();
  if (user.role !== "CLIENT") redirect("/tasks");
  const { field, category } = await searchParams;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Describe your task</h1>
        <p className="text-muted">A clear description and a clear "done when" get the best results.</p>
      </div>
      <PostTaskForm defaultField={field ?? "dev"} defaultTask={category} />
    </div>
  );
}
