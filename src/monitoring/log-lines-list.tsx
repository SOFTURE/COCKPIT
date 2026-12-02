// The Monitoring tab's log lines (MON-2), newest first: each line is a row of the theme's FoldRow with its message on one
// line and the time and service under it, the level as a badge in the right column. Opened, the whole message
// (wrapping, its own line breaks kept) and a table with the exact time, level and service.
import { Badge, FoldRow, List, ListItem, TONE_COLORS, type Tone } from "@softure-ai/theme-notion";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { LogLine, LogLineLevel } from "./log-lines.ts";

const LEVEL_TONES: Readonly<Record<LogLineLevel, Tone>> = { error: "danger", warn: "warning" };

export interface LogLinesListProps {
  readonly lines: readonly LogLine[];
  readonly copy: AppMessages["monitoring"]["lines"];
  readonly levels: AppMessages["monitoring"]["series"];
  readonly locale: string;
  readonly timeZone: string;
}

export function LogLinesList({ lines, copy, levels, locale, timeZone }: LogLinesListProps) {
  const shortTime = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone });
  const fullTime = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "long", timeZone });
  return (
    <List aria-label={copy.listLabel} density="roomy" className="border-t border-border" data-log-lines="">
      {lines.map((line) => {
        const level = levels[line.level];
        const service = line.service ?? copy.noService;
        return (
          <ListItem key={line.id} data-log-line={line.id} data-level={line.level} className="*:data-[slot=fold-row-with-actions]:border-b-0">
            <FoldRow
              size="touch"
              align="start"
              sideLayout="inline"
              status={
                <Badge variant="tag" color={TONE_COLORS[LEVEL_TONES[line.level]] ?? "default"} data-log-level={line.level}>
                  {level}
                </Badge>
              }
              summary={
                <span className="grid w-full min-w-0 gap-0.5">
                  {/* One line while closed; the whole message, wrapping with its own line breaks, once the row is open. */}
                  <span className="line-clamp-1 min-w-0 break-all font-mono text-small group-open/fold-row:line-clamp-none group-open/fold-row:whitespace-pre-wrap" data-log-message="">
                    {line.message}
                  </span>
                  <span className="flex min-w-0 flex-wrap gap-x-2 text-small text-muted-foreground">
                    <time dateTime={new Date(line.at).toISOString()} data-log-time="">
                      {shortTime.format(line.at)}
                    </time>
                    <span aria-hidden="true">·</span>
                    <span className="min-w-0 break-all" data-log-service="">
                      {service}
                    </span>
                  </span>
                </span>
              }
              detailsLabel={fillMessage(copy.detailsLabel, { time: shortTime.format(line.at) })}
              details={[
                { key: "time", label: copy.timeLabel, value: fullTime.format(line.at) },
                { key: "level", label: copy.levelLabel, value: level },
                { key: "service", label: copy.serviceLabel, value: service },
                ...(line.isCut ? [{ key: "cut", label: copy.messageLabel, value: copy.cutNote }] : []),
              ]}
            />
          </ListItem>
        );
      })}
    </List>
  );
}
