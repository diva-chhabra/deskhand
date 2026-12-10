import { DraftNotice } from "@/components/legal";

export const metadata = { title: "Privacy · Deskhand" };

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-4 leading-relaxed [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Privacy policy</h1>
      <p className="text-sm text-muted">Last updated: [DATE]</p>
      <DraftNotice />
      <h2>Who is responsible for your data</h2>
      <p>[YOUR NAME OR COMPANY] is the data controller under UK GDPR. Contact: [EMAIL].</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> name, email, a securely hashed password (we can't read it), or your Google account ID if you sign in with Google.</li>
        <li><strong>Professional profiles:</strong> headline, bio, skills, hourly rate and experience, which are shown publicly to clients.</li>
        <li><strong>Tasks and messages:</strong> task descriptions, links to delivered work, chat messages, reviews and payment records.</li>
        <li><strong>Technical:</strong> a session cookie that keeps you logged in, and failed login attempts (to stop password guessing). We don't use advertising or tracking cookies.</li>
      </ul>
      <h2>Why we use it (lawful basis)</h2>
      <ul>
        <li>To provide the service you signed up for (contract).</li>
        <li>To keep accounts and payments secure and prevent fraud (legitimate interests).</li>
        <li>To meet legal and tax obligations (legal obligation).</li>
      </ul>
      <h2>Who we share it with</h2>
      <p>The other person on a task sees your name and what you write on that task. Our service providers process data for us: hosting ([e.g. Vercel]), database ([e.g. Turso]), email ([e.g. Resend]), Google (if you use Google sign-in) and, when live, payments ([e.g. Stripe]). We don't sell your data.</p>
      <h2>How long we keep it</h2>
      <p>While your account is open. When you delete your account we remove your name, email, profile and sign-in details straight away. Task and payment records are kept, without your name, for [6 YEARS, for accounting] .</p>
      <h2>Your rights</h2>
      <p>You can access, correct, export or delete your data, and object to how we use it. Delete your account from your account page, or email [EMAIL] for anything else. You can also complain to the Information Commissioner's Office (ico.org.uk).</p>
    </article>
  );
}
