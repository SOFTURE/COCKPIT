// The runner provider's invoice of each month and the budget thresholds passed. The primary key keeps a threshold to one
// notice a month, however many passes see the cost above it.
import { ok, type Result } from "@softure-ai/core";
import type { Queryable } from "@softure-ai/db";
import { sql } from "drizzle-orm";
import { fail } from "./usage.ts";

/** What the provider billed for a month so far: before its discounts and credits, and after them. */
export interface InvoiceAmounts {
  readonly grossUsd: number;
  readonly netUsd: number;
}

/** The last answer for a month: the amounts, or why there are none. */
export type StoredInvoice = ({ readonly kind: "read" } & InvoiceAmounts) | { readonly kind: "failed"; readonly reason: string };

export interface RecordInvoiceInput {
  readonly month: string;
  readonly invoice: StoredInvoice;
  readonly readAt: Date;
}

export interface CrossedThreshold {
  readonly usd: number;
  readonly crossedAt: Date;
}

/** The notice to show: the highest threshold no member confirmed yet. */
export interface ThresholdNotice {
  readonly month: string;
  readonly thresholdUsd: number;
  readonly budgetUsd: number;
}

export async function recordInvoice(db: Queryable, { month, invoice, readAt }: RecordInvoiceInput): Promise<Result<undefined>> {
  const amounts = invoice.kind === "read" ? invoice : null;
  const failure = invoice.kind === "failed" ? invoice.reason : null;
  try {
    await db.execute(sql`
      insert into ci_usage.invoices (month, gross_usd, net_usd, failure, read_at)
      values (${month}, ${amounts?.grossUsd ?? null}, ${amounts?.netUsd ?? null}, ${failure}, ${readAt})
      on conflict (month) do update set
        gross_usd = excluded.gross_usd, net_usd = excluded.net_usd, failure = excluded.failure, read_at = excluded.read_at`);
    return ok();
  } catch (error) {
    return fail("recording an invoice", error);
  }
}

/** Forgets a month's invoice: billing is no longer configured, so an old amount must not stand. */
export async function deleteInvoice(db: Queryable, month: string): Promise<Result<undefined>> {
  try {
    await db.execute(sql`delete from ci_usage.invoices where month = ${month}`);
    return ok();
  } catch (error) {
    return fail("deleting an invoice", error);
  }
}

export async function findInvoice(db: Queryable, month: string): Promise<Result<StoredInvoice | null>> {
  type Row = { gross_usd: string | number | null; net_usd: string | number | null; failure: string | null };
  try {
    const answer = await db.execute<Row>(sql`select gross_usd, net_usd, failure from ci_usage.invoices where month = ${month}`);
    const [row] = answer.rows;
    if (row === undefined) {
      return ok(null);
    }
    return ok(row.failure === null ? { kind: "read", grossUsd: Number(row.gross_usd), netUsd: Number(row.net_usd) } : { kind: "failed", reason: row.failure });
  } catch (error) {
    return fail("reading an invoice", error);
  }
}

export interface RecordThresholdsInput {
  readonly month: string;
  readonly budgetUsd: number;
  readonly thresholdsUsd: readonly number[];
  readonly crossedAt: Date;
}

/** Records the thresholds passed and answers the ones this call recorded first, lowest first. */
export async function recordThresholds(db: Queryable, input: RecordThresholdsInput): Promise<Result<number[]>> {
  if (input.thresholdsUsd.length === 0) {
    return ok([]);
  }
  try {
    const answer = await db.execute<{ threshold_usd: string | number }>(sql`
      insert into ci_usage.thresholds (month, threshold_usd, budget_usd, crossed_at)
      select ${input.month}, passed.value::numeric, ${input.budgetUsd}::numeric, ${input.crossedAt}::timestamptz
      from jsonb_array_elements_text(${JSON.stringify(input.thresholdsUsd)}::jsonb) as passed(value)
      on conflict (month, threshold_usd) do nothing
      returning threshold_usd`);
    return ok(answer.rows.map((row) => Number(row.threshold_usd)).sort((a, b) => a - b));
  } catch (error) {
    return fail("recording thresholds", error);
  }
}

export async function findCrossedThresholds(db: Queryable, month: string): Promise<Result<CrossedThreshold[]>> {
  try {
    const answer = await db.execute<{ threshold_usd: string | number; crossed_at: string | Date }>(sql`
      select threshold_usd, crossed_at from ci_usage.thresholds where month = ${month} order by threshold_usd`);
    return ok(answer.rows.map((row) => ({ usd: Number(row.threshold_usd), crossedAt: new Date(row.crossed_at) })));
  } catch (error) {
    return fail("listing thresholds", error);
  }
}

export async function findThresholdNotice(db: Queryable): Promise<Result<ThresholdNotice | null>> {
  try {
    const answer = await db.execute<{ month: string; threshold_usd: string | number; budget_usd: string | number }>(sql`
      select month, threshold_usd, budget_usd from ci_usage.thresholds
      where confirmed_at is null order by month desc, threshold_usd desc limit 1`);
    const [row] = answer.rows;
    return ok(row === undefined ? null : { month: row.month, thresholdUsd: Number(row.threshold_usd), budgetUsd: Number(row.budget_usd) });
  } catch (error) {
    return fail("reading the threshold notice", error);
  }
}

export interface ConfirmThresholdInput {
  readonly month: string;
  readonly thresholdUsd: number;
  readonly confirmedAt: Date;
}

/** Confirms the notice a member saw and every lower or earlier one; a threshold passed since then stays. */
export async function confirmThresholds(db: Queryable, input: ConfirmThresholdInput): Promise<Result<undefined>> {
  try {
    await db.execute(sql`
      update ci_usage.thresholds set confirmed_at = ${input.confirmedAt}
      where confirmed_at is null and (month < ${input.month} or (month = ${input.month} and threshold_usd <= ${input.thresholdUsd}))`);
    return ok();
  } catch (error) {
    return fail("confirming thresholds", error);
  }
}
