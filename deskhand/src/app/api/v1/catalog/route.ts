import { json } from "@/lib/api";
import { CATALOG, FIELDS, SKILLS } from "@/lib/catalog";
import { CLIENT_FEE_RATE, DEVELOPER_FEE_RATE, MAX_REVISIONS } from "@/lib/tasks";

// GET -> categories (each with its skills and task types), plus flat lists and fee rates.
export function GET() {
  return json({
    fields: FIELDS,
    catalog: CATALOG,
    stacks: SKILLS,
    clientFeeRate: CLIENT_FEE_RATE,
    developerFeeRate: DEVELOPER_FEE_RATE,
    maxRevisions: MAX_REVISIONS,
  });
}
