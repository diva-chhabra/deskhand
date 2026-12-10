import { DraftNotice } from "@/components/legal";

export const metadata = { title: "Terms · Deskhand" };

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-4 leading-relaxed [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Terms of use</h1>
      <p className="text-sm text-muted">Last updated: [DATE]</p>
      <DraftNotice />
      <h2>1. Who we are</h2>
      <p>Deskhand is run by [YOUR NAME OR COMPANY], [ADDRESS], United Kingdom. Contact: [EMAIL].</p>
      <h2>2. What Deskhand does</h2>
      <p>Deskhand is a marketplace. Clients describe small professional tasks (for example accounting, software, planning, marketing or design) and choose a professional to do them. Professionals are independent: they are not our employees, and each task is an agreement between the client and the developer. We provide the platform, hold payments while work is reviewed, and help settle disputes.</p>
      <h2>3. Accounts</h2>
      <p>You must be 18 or over and give accurate details. Keep your password secret; you're responsible for activity on your account. You can delete your account at any time from your account page.</p>
      <h2>4. Professionals</h2>
      <p>We review professionals before they can be hired and may decline or remove a profile. Professionals set their own hourly rate, must describe their skills and qualifications honestly, must hold any licence or registration their work legally requires, and must have the right to do the work they accept. Deskhand does not provide regulated advice (for example regulated financial or legal advice).</p>
      <h2>5. Tasks, payments and fees</h2>
      <p>The price of a task is the professional's hourly rate times the estimated hours agreed when hiring. When a client hires, the full amount plus our client fee (currently 10%) is held. When the client approves the work, or doesn't respond within 72 hours of it being submitted, the professional is paid the price minus our professional fee (currently 10%). If the professional declines, or the client cancels before work starts, the client is refunded.</p>
      <p><strong>Beta:</strong> during the beta, no real money is charged or paid. [Update this section when payments go live.]</p>
      <h2>6. Changes and disputes</h2>
      <p>Each task includes two rounds of changes. If the client and professional can't agree after that, either can open a dispute. We'll review the task description, the agreed acceptance criteria and the delivered work, and decide whether to release or refund the payment.</p>
      <h2>7. Work, access and confidentiality</h2>
      <p>Clients own the work a professional delivers once it's paid for. Professionals must keep client files, data and information confidential, use any access (for example to accounts, documents or code) only for the task, and never ask for or share passwords or secrets in chat.</p>
      <h2>8. Acceptable use</h2>
      <p>Don't use Deskhand for anything illegal, harmful or deceptive, to harass anyone, or to take payment outside the platform for work found here.</p>
      <h2>9. Liability</h2>
      <p>[A SOLICITOR SHOULD WRITE THIS SECTION, including limits on liability and what isn't excluded under UK consumer law.]</p>
      <h2>10. Changes to these terms</h2>
      <p>We'll tell you by email before important changes take effect.</p>
    </article>
  );
}
