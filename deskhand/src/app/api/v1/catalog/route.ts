import { json } from "@/lib/api";
import { CATALOG, STACKS } from "@/lib/catalog";
import { CLIENT_FEE_RATE, DEVELOPER_FEE_RATE, MAX_REVISIONS } from "@/lib/tasks";

export function GET() {
  return json({ catalog: CATALOG, stacks: STACKS, clientFeeRate: CLIENT_FEE_RATE, developerFeeRate: DEVELOPER_FEE_RATE, maxRevisions: MAX_REVISIONS });
}
