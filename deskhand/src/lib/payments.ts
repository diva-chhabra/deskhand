// Escrow provider. The app only calls these three functions, so swapping the
// mock for Stripe Connect is contained to this file.
//
// Stripe Connect mapping ("separate charges and transfers"):
//   holdFunds    -> create a PaymentIntent on the platform account for the client total
//   releaseFunds -> stripe.transfers.create({ amount: developer payout, destination: dev's connected account })
//   refundFunds  -> stripe.refunds.create({ payment_intent })
// Developers onboard with Stripe Express accounts (Stripe handles KYC and tax forms).

import { eq } from "drizzle-orm";
import { payments } from "@/db/schema";
import type { Tx } from "./db";
import { computeFees } from "./tasks";

export async function holdFunds(tx: Tx, taskId: string, priceCents: number) {
  const fees = computeFees(priceCents);
  const values = { priceCents, clientFeeCents: fees.clientFeeCents, developerFeeCents: fees.developerFeeCents, status: "HELD" as const, provider: "mock" };
  // A task can be re-hired after a decline, so replace any earlier (refunded) hold.
  await tx.insert(payments).values({ taskId, ...values }).onConflictDoUpdate({ target: payments.taskId, set: values });
}

export async function releaseFunds(tx: Tx, taskId: string) {
  await tx.update(payments).set({ status: "RELEASED" }).where(eq(payments.taskId, taskId));
}

export async function refundFunds(tx: Tx, taskId: string) {
  await tx.update(payments).set({ status: "REFUNDED" }).where(eq(payments.taskId, taskId));
}
