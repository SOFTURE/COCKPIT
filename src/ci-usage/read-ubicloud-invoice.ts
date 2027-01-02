// What Ubicloud billed this month for GitHub runners, from its billing API (optional): `UBICLOUD_API_TOKEN`, a token that
// may only read billing, and `UBICLOUD_PROJECT_ID`. Other services of the same Ubicloud project are left out; its discounts
// and credits are shared out in proportion, and tax is not counted.
import { requestJson, type FetchFunction } from "@softure-ai/core";
import { z } from "zod";
import type { StoredInvoice } from "../../modules/ci-usage/budget.ts";
import { getBillingMonth } from "./month.ts";

export const UBICLOUD_API_URL = "https://api.ubicloud.com";
/** Runner minutes, concurrency and cache: every line of GitHub runners starts so. */
const RUNNER_RESOURCE_PREFIX = "GitHub";

const invoiceSchema = z.object({
  begin_time: z.string(),
  subtotal: z.number().nonnegative(),
  discount: z.number(),
  credit: z.number(),
  items: z.array(z.object({ resource_type: z.string(), cost: z.number() })).optional(),
});

export interface UbicloudAccess {
  readonly token: string;
  readonly projectId: string;
}

/** The configured access, or null while either name is unset: the cost is then estimated. */
export function getUbicloudAccess(env: Readonly<Record<string, string | undefined>>): UbicloudAccess | null {
  const token = env.UBICLOUD_API_TOKEN?.trim() ?? "";
  const projectId = env.UBICLOUD_PROJECT_ID?.trim() ?? "";
  return token === "" || projectId === "" ? null : { token, projectId };
}

export interface ReadInvoiceOptions {
  readonly access: UbicloudAccess;
  readonly now: Date;
  readonly fetch?: FetchFunction;
}

/** The running month's amounts for GitHub runners, or the reason there are none. */
export async function readUbicloudInvoice({ access, now, fetch }: ReadInvoiceOptions): Promise<StoredInvoice> {
  const answer = await requestJson({
    url: `${UBICLOUD_API_URL}/project/${encodeURIComponent(access.projectId)}/billing/invoice/current`,
    headers: { Accept: "application/json", Authorization: `Bearer ${access.token}` },
    schema: invoiceSchema,
    fetch,
  });
  if (!answer.ok) {
    const isRefused = answer.status === 401 || answer.status === 403 || answer.status === 404;
    return { kind: "failed", reason: isRefused ? "refused" : answer.status === 200 ? "invalid_answer" : "unavailable" };
  }
  const invoice = answer.value;
  // Until the last month's invoice is issued, the current one still starts in that month.
  if (!(Date.parse(invoice.begin_time) >= getBillingMonth(now).start.getTime())) {
    return { kind: "failed", reason: "previous_month" };
  }
  const grossUsd = (invoice.items ?? []).filter((item) => item.resource_type.startsWith(RUNNER_RESOURCE_PREFIX)).reduce((sum, item) => sum + item.cost, 0);
  const payable = Math.max(0, invoice.subtotal - invoice.discount - invoice.credit);
  return { kind: "read", grossUsd, netUsd: invoice.subtotal === 0 ? 0 : Math.min(grossUsd, (grossUsd / invoice.subtotal) * payable) };
}
