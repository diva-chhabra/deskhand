import Link from "next/link";
import QRCode from "qrcode";
import { backupCodesLeft, googleReauthValid, pendingSecret } from "@/lib/auth";
import { config, googleEnabled } from "@/lib/config";
import { getReauthToken, requireUser } from "@/lib/session";
import { ErrorNote } from "@/components/ui";
import { otpauthUri, prettySecret } from "@/lib/totp";
import { ConfirmForm, DisableForm, RegenerateForm, StartForm } from "./TwoFactorForms";

export const dynamic = "force-dynamic";

export default async function TwoFactorPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const user = await requireUser();
  const googleConfirmed = !user.passwordHash && (await googleReauthValid(await getReauthToken(), user.id));
  const secret = pendingSecret(user);
  const qr = secret ? await QRCode.toDataURL(otpauthUri(secret, user.email), { margin: 1, width: 220 }) : null;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <p className="text-sm"><Link href="/account">← Your account</Link></p>
      <h1 className="font-display text-3xl font-semibold tracking-tight">Two-factor authentication</h1>
      <ErrorNote error={error} />

      {user.totpEnabledAt ? (
        <>
          <section className="card space-y-3 p-6">
            <p><span className="font-semibold text-emerald-700">✓ On.</span> Logging in needs your password (or Google) and a code from your authenticator app.</p>
            <p className="text-sm text-muted">Backup codes left: {backupCodesLeft(user)}</p>
          </section>
          <section className="card space-y-3 p-6">
            <h2 className="text-lg font-semibold">Get new backup codes</h2>
            <p className="text-sm text-muted">This replaces your old backup codes.</p>
            <RegenerateForm />
          </section>
          <section className="card space-y-3 p-6">
            <h2 className="text-lg font-semibold">Turn off</h2>
            <DisableForm hasPassword={!!user.passwordHash} />
          </section>
        </>
      ) : qr && secret ? (
        <section className="card space-y-4 p-6">
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Install an authenticator app (Google Authenticator, Authy, 1Password, Microsoft Authenticator).</li>
            <li>Scan this QR code, or type the key by hand.</li>
            <li>Enter the 6-digit code the app shows to finish.</li>
          </ol>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code for your authenticator app" width={220} height={220} className="rounded-lg border border-line" />
          <p className="text-sm"><span className="text-muted">Key:</span> <code className="select-all font-mono">{prettySecret(secret)}</code></p>
          <ConfirmForm />
        </section>
      ) : (
        <section className="card space-y-3 p-6">
          <p>Add a second step to logging in. Even if someone learns your password, they can't get in without your phone.</p>
          {config.requireTwoFactor && <p className="text-sm text-muted">Two-factor authentication is required before you can post tasks, hire or accept work.</p>}
          <StartForm hasPassword={!!user.passwordHash} googleConfirmed={googleConfirmed} googleAvailable={googleEnabled() && !!user.googleId} />
        </section>
      )}
    </div>
  );
}
