// What CI cost this month in every watched project together (FR-18): spent, left, the month at this pace and the minutes,
// then, folded, the cost by project and the most expensive workflows.
import { StatCards, StatsFold, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, type StatCard } from "@softure-ai/theme-notion";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { SectionCard } from "../shell/section-card.tsx";
import type { CiUsage } from "./build-ci-usage.ts";
import { CI_USAGE_ANCHOR } from "./ci-budget-notice.tsx";
import { createMinutesFormatter, createUsdFormatter, formatMonth } from "./format-ci-usage.ts";

type CiUsageCopy = AppMessages["ciUsage"];

/** From this share of the budget on, the amount reads as a warning. */
const WARNING_SHARE = 0.8;

export interface CiUsageSectionProps {
  readonly usage: CiUsage;
  readonly copy: CiUsageCopy;
  readonly locale: string;
  readonly formatTime: (date: Date) => string;
}

function getSpentTone({ spentUsd, budgetUsd }: CiUsage): StatCard["tone"] {
  if (spentUsd >= budgetUsd) {
    return "danger";
  }
  return spentUsd >= budgetUsd * WARNING_SHARE ? "warning" : undefined;
}

function buildCards(usage: CiUsage, copy: CiUsageCopy, locale: string): StatCard[] {
  const formatUsd = createUsdFormatter(locale);
  const formatMinutes = createMinutesFormatter(locale);
  const { minutesByProvider, forecastUsd } = usage;
  const isOver = usage.remainingUsd < 0;
  const isForecastOver = forecastUsd !== null && forecastUsd > usage.budgetUsd;
  const tone = getSpentTone(usage);
  return [
    { key: "spent", label: copy.spent, value: formatUsd(usage.spentUsd), hint: fillMessage(copy.ofBudget, { budget: formatUsd(usage.budgetUsd) }), progress: (usage.spentUsd / usage.budgetUsd) * 100, ...(tone === undefined ? {} : { tone }) },
    { key: "left", label: isOver ? copy.over : copy.left, value: formatUsd(Math.abs(usage.remainingUsd)), ...(isOver ? { tone: "danger" as const } : {}) },
    {
      key: "forecast",
      label: copy.forecast,
      value: forecastUsd === null ? "—" : formatUsd(forecastUsd),
      ...(forecastUsd === null ? { hint: copy.forecastUnknown } : {}),
      ...(isForecastOver ? { hint: copy.forecastOver, tone: "warning" as const } : {}),
    },
    {
      key: "minutes",
      label: copy.minutes,
      value: formatMinutes(usage.minutes),
      hint: fillMessage(copy.minutesByProvider, { ubicloud: formatMinutes(minutesByProvider.ubicloud), github: formatMinutes(minutesByProvider["github-hosted"]), own: formatMinutes(minutesByProvider["self-hosted"]) }),
    },
  ];
}

function describeInvoiceFailure(copy: CiUsageCopy, reason: string): string {
  return copy.invoiceFailures[reason as keyof CiUsageCopy["invoiceFailures"]] ?? copy.invoiceFailures.unavailable;
}

/** What to know about the figures, one sentence each. */
function buildNotes({ usage, copy, locale }: CiUsageSectionProps): string[] {
  const formatUsd = createUsdFormatter(locale);
  const passed = usage.thresholds.filter((threshold) => threshold.crossedAt !== null).map((threshold) => formatUsd(threshold.usd));
  return [
    passed.length === 0 ? null : fillMessage(copy.thresholdsPassed, { thresholds: passed.join(", ") }),
    usage.ubicloud.source === "invoice" ? copy.sourceInvoice : usage.minutesByProvider.ubicloud > 0 || usage.ubicloud.invoiceFailure !== null ? copy.sourceEstimate : null,
    usage.ubicloud.invoiceFailure === null ? null : describeInvoiceFailure(copy, usage.ubicloud.invoiceFailure),
    usage.unassignedUsd === 0 ? null : fillMessage(copy.unassigned, { amount: formatUsd(usage.unassignedUsd) }),
  ].filter((note) => note !== null);
}

interface CostRow {
  readonly key: string;
  readonly name: string;
  readonly detail?: string;
  readonly minutes: number;
  readonly usd: number;
}

function CostTable({ label, nameLabel, rows, copy, locale }: { readonly label: string; readonly nameLabel: string; readonly rows: readonly CostRow[]; readonly copy: CiUsageCopy; readonly locale: string }) {
  const formatUsd = createUsdFormatter(locale);
  const formatMinutes = createMinutesFormatter(locale);
  return (
    <Table aria-label={label}>
      <TableHeader>
        <TableRow>
          <TableHead>{nameLabel}</TableHead>
          <TableHead className="text-right">{copy.minutes}</TableHead>
          <TableHead className="text-right">{copy.cost}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell className="whitespace-normal break-words">
              {row.name}
              {row.detail === undefined ? null : <span className="block text-small text-muted-foreground">{row.detail}</span>}
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatMinutes(row.minutes)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatUsd(row.usd)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function CiUsageSection(props: CiUsageSectionProps) {
  const { usage, copy, locale, formatTime } = props;
  const notes = buildNotes(props);
  const read = usage.readAt === null ? copy.neverRead : fillMessage(copy.readAt, { time: formatTime(usage.readAt) });
  const projects = usage.projects.filter((project) => project.minutes > 0).map((project) => ({ key: project.project, name: project.project, minutes: project.minutes, usd: project.usd }));
  const workflows = usage.workflows.map((workflow) => ({ key: `${workflow.project} ${workflow.path}`, name: workflow.workflow, detail: workflow.project, minutes: workflow.minutes, usd: workflow.usd }));
  return (
    <SectionCard id={CI_USAGE_ANCHOR} title={fillMessage(copy.title, { month: formatMonth(locale, usage.month) })} description={`${copy.description} ${read}`}>
      <div className="flex flex-col gap-4">
        <StatCards label={copy.statsLabel} cards={buildCards(usage, copy, locale)} isOneRow />
        {notes.length === 0 ? null : <p className="text-small text-muted-foreground">{notes.join(" ")}</p>}
        {usage.incompleteProjects.length === 0 ? null : (
          <p className="break-words text-small" data-ci-usage-incomplete="">
            {fillMessage(copy.incomplete, { projects: usage.incompleteProjects.join(", ") })}
          </p>
        )}
        {projects.length === 0 ? null : (
          <StatsFold title={copy.breakdown}>
            <div className="flex flex-col gap-4">
              <CostTable label={copy.projectsLabel} nameLabel={copy.project} rows={projects} copy={copy} locale={locale} />
              <CostTable label={copy.workflowsLabel} nameLabel={copy.workflow} rows={workflows} copy={copy} locale={locale} />
            </div>
          </StatsFold>
        )}
      </div>
    </SectionCard>
  );
}
