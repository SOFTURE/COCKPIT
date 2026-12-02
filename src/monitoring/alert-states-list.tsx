// The Monitoring tab's alert rules (MON-3), most severe first: each rule is a row of the theme's FoldRow with its title on
// one line and since when it is in its state under it, the state as a badge in the right column. Opened, a table with
// the state, the exact time since when, and its last state changes (newest first), or why there are none.
import { Badge, FoldRow, List, ListItem, TONE_COLORS, type Tone } from "@softure-ai/theme-notion";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { AlertRuleRow, AlertState } from "./alert-states.ts";

const STATE_TONES: Readonly<Record<AlertState, Tone>> = { firing: "danger", error: "danger", pending: "warning", no_data: "muted", normal: "success" };

export interface AlertStatesListProps {
  readonly rules: readonly AlertRuleRow[];
  readonly copy: AppMessages["monitoring"]["alerts"];
  readonly locale: string;
  readonly timeZone: string;
}

export function AlertStatesList({ rules, copy, locale, timeZone }: AlertStatesListProps) {
  const shortTime = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone });
  const fullTime = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "long", timeZone });
  return (
    <List aria-label={copy.listLabel} density="roomy" className="border-t border-border" data-alert-rules="">
      {rules.map((rule) => {
        const state = copy.states[rule.state];
        const history =
          rule.history === null || rule.history.length === 0
            ? [{ key: "history", label: copy.historyLabel, value: rule.history === null ? copy.historyUnavailable : copy.historyEmpty }]
            : rule.history.map((change, index) => ({
                key: `change-${String(index)}`,
                label: shortTime.format(change.at),
                value: fillMessage(copy.change, { from: copy.states[change.from], to: copy.states[change.to] }),
              }));
        return (
          <ListItem key={rule.id} data-alert-rule={rule.id} data-state={rule.state} className="*:data-[slot=fold-row-with-actions]:border-b-0">
            <FoldRow
              size="touch"
              align="start"
              sideLayout="inline"
              status={
                <Badge variant="tag" color={TONE_COLORS[STATE_TONES[rule.state]] ?? "default"} data-alert-state={rule.state}>
                  {state}
                </Badge>
              }
              summary={
                <span className="grid w-full min-w-0 gap-0.5">
                  <span className="line-clamp-1 min-w-0 break-all text-small font-medium group-open/fold-row:line-clamp-none" data-alert-title="">
                    {rule.title}
                  </span>
                  <span className="text-small text-muted-foreground" data-alert-since="">
                    {rule.since === null ? (
                      copy.sinceUnknown
                    ) : (
                      <time dateTime={new Date(rule.since).toISOString()}>{fillMessage(copy.since, { time: shortTime.format(rule.since) })}</time>
                    )}
                  </span>
                </span>
              }
              detailsLabel={fillMessage(copy.detailsLabel, { rule: rule.title })}
              details={[
                { key: "state", label: copy.stateLabel, value: state },
                { key: "since", label: copy.sinceLabel, value: rule.since === null ? copy.unknown : fullTime.format(rule.since) },
                ...history,
              ]}
            />
          </ListItem>
        );
      })}
    </List>
  );
}
