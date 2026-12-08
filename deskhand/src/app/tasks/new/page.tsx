import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { PostTaskForm } from "./PostTaskForm";

export default async function NewTaskPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const user = await requireUser();
  if (user.role !== "CLIENT") redirect("/tasks");
  const { category } = await searchParams;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Post a task</h1>
        <p className="text-muted">Clear acceptance criteria get claimed faster and approved on the first PR.</p>
      </div>
      <PostTaskForm defaultCategory={category ?? "bug"} />
    </div>
  );
}
