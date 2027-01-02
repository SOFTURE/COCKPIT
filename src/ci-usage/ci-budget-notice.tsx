// The notice of a CI budget threshold just passed (FR-18), on the inbox and the Projects screen until a member confirms it.
// Each threshold is announced once a month; it informs and stops nothing.
import { Alert, AlertDescription, AlertTitle, Button } from "@softure-ai/theme-notion";
import { Gauge } from "lucide-react";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { ThresholdNotice } from "../../modules/ci-usage/budget.ts";
import { ActionLink } from "../shell/action-link.tsx";
import { createUsdFormatter, formatMonth } from "./format-ci-usage.ts";

/** The section's anchor on the Projects screen. */
export const CI_USAGE_ANCHOR = "ci-usage-heading";

export interface CiBudgetNoticeProps {
  readonly notice: ThresholdNotice;
  readonly copy: AppMessages["ciUsage"];
  readonly locale: string;
  readonly action: (formData: FormData) => Promise<void>;
}

export function CiBudgetNotice({ notice, copy, locale, action }: CiBudgetNoticeProps) {
  const formatUsd = createUsdFormatter(locale);
  const isWholeBudget = notice.thresholdUsd >= notice.budgetUsd;
  const title = fillMessage(copy.noticeTitle, { threshold: formatUsd(notice.thresholdUsd), budget: formatUsd(notice.budgetUsd), month: formatMonth(locale, notice.month) });
  return (
    <Alert variant={isWholeBudget ? "red" : "orange"} data-ci-budget-notice={notice.thresholdUsd}>
      <Gauge aria-hidden="true" />
      <AlertTitle className="line-clamp-none">{title}</AlertTitle>
      <AlertDescription>
        <p>{isWholeBudget ? copy.noticeOverText : copy.noticeText}</p>
        <form action={action} className="mt-2 flex flex-wrap items-center gap-2">
          <input type="hidden" name="month" value={notice.month} />
          <input type="hidden" name="thresholdUsd" value={notice.thresholdUsd} />
          <Button type="submit" variant="outline" size="touch" className="md:h-7 md:px-2.5">
            {copy.noticeConfirm}
          </Button>
          <ActionLink href={`/projects#${CI_USAGE_ANCHOR}`}>{copy.noticeOpen}</ActionLink>
        </form>
      </AlertDescription>
    </Alert>
  );
}
