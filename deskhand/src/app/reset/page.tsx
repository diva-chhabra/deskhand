import { ResetForm } from "./ResetForm";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-5">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Choose a new password</h1>
      <ResetForm token={token ?? ""} />
    </div>
  );
}
