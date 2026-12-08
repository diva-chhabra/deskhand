import type { TaskStatus } from "./types";

export function usd(cents: number, whole = false): string {
  const dollars = cents / 100;
  const fixed = whole ? Math.round(dollars).toString() : dollars.toFixed(2);
  const [int, dec] = fixed.split(".");
  const withCommas = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `$${withCommas}${dec ? `.${dec}` : ""}`;
}

export function timeAgo(iso: string): string {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}

export const STATUS_LABEL: Record<TaskStatus, string> = {
  OPEN: "Choosing a developer",
  OFFERED: "Waiting for developer",
  CLAIMED: "In progress",
  SUBMITTED: "PR ready for review",
  CHANGES_REQUESTED: "Changes requested",
  APPROVED: "Approved and paid",
  DISPUTED: "In dispute",
  CANCELLED: "Cancelled",
};

/** Background and text colour for each status badge. */
export const STATUS_COLORS: Record<TaskStatus, [string, string]> = {
  OPEN: ["#FFF6E0", "#8A5A00"],
  OFFERED: ["#F1ECFF", "#5B2DB0"],
  CLAIMED: ["#EEF0F3", "#3A3F48"],
  SUBMITTED: ["#E6EDFF", "#1E3FB0"],
  CHANGES_REQUESTED: ["#FFF0E5", "#9A3F00"],
  APPROVED: ["#E3F4EA", "#146C3A"],
  DISPUTED: ["#FDECEC", "#A11A1A"],
  CANCELLED: ["#EEF0F3", "#5A5E66"],
};
