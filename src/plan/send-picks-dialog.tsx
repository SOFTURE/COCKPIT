"use client";

// "Send to work" on the Board (PL-3): a full-width button at the top of Next, off while Next is empty. It opens a
// confirmation that lists the picks Next shows, by project, and says what happens; only the confirmation sends. The
// picks are sent one after another on the server, and the dialog then shows each item's result: the issue it became
// (now or earlier), or why not with a Retry for that item alone. The dialog keeps the picks it opened with, so the
// board's re-render after a send (sent items leave Next) does not change what it shows.
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  FieldError,
} from "@softure-ai/theme-notion";
import { Rocket, RotateCw } from "lucide-react";
import { useState, useTransition } from "react";
import { fillMessage } from "../../messages/index.ts";
import { ItemIdColumns } from "../shell/item-id-columns.tsx";
import type { PlanCardCopy } from "./plan-card.tsx";
import type { PlanNextEntry } from "./plan-moves.tsx";
import { getPickKey, toPick, type PickRef } from "./plan-picks.ts";
import type { PickSendRow, SendPicksState } from "./send-picks-state.ts";

export type SendPicksAction = (picks: readonly PickRef[]) => Promise<SendPicksState>;

// 44 px on a phone, the theme's 28 px control from md up (as the page's other actions).
const CONTROL_SIZE = "md:h-7 md:px-2.5";

type Phase = "confirm" | "sending" | "done";

interface ProjectPicks {
  readonly projectName: string;
  readonly entries: readonly PlanNextEntry[];
}

function getEntryKey(entry: PlanNextEntry): string {
  return getPickKey(toPick(entry.group, entry.card));
}

/** The picks by project, projects in the order their first pick appears, picks in the owner's order. */
function groupByProject(entries: readonly PlanNextEntry[]): ProjectPicks[] {
  const byProject = new Map<string, PlanNextEntry[]>();
  for (const entry of entries) {
    byProject.set(entry.group.projectName, [...(byProject.get(entry.group.projectName) ?? []), entry]);
  }
  return [...byProject.entries()].map(([projectName, picks]) => ({ projectName, entries: picks }));
}

interface ResultLineProps {
  readonly id: string;
  readonly row: PickSendRow | undefined;
  readonly isRetrying: boolean;
  readonly copy: PlanCardCopy["plan"]["send"];
  readonly onRetry: () => void;
}

function ResultLine({ id, row, isRetrying, copy, onRetry }: ResultLineProps) {
  if (row === undefined) {
    return null;
  }
  if (row.status !== "failed") {
    return (
      <a href={row.issueUrl} rel="noreferrer" target="_blank" className="text-small underline underline-offset-2" data-send-issue="">
        {row.message}
      </a>
    );
  }
  const retryLabel = fillMessage(copy.retryLabel, { id });
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="min-w-0 break-words text-small text-destructive" data-send-error="">
        {row.message}
      </span>
      <Button type="button" variant="outline" size="touch" className={CONTROL_SIZE} onClick={onRetry} disabled={isRetrying} aria-label={retryLabel} title={retryLabel} data-send-retry="">
        <RotateCw aria-hidden="true" />
        {isRetrying ? copy.sending : copy.retry}
      </Button>
    </span>
  );
}

export interface SendPicksControlProps {
  /** The picks Next shows, in the owner's order. */
  readonly entries: readonly PlanNextEntry[];
  readonly copy: PlanCardCopy;
  readonly send: SendPicksAction;
}

export function SendPicksControl({ entries, copy, send }: SendPicksControlProps) {
  const sendCopy = copy.plan.send;
  const [isOpen, setIsOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("confirm");
  const [picked, setPicked] = useState<readonly PlanNextEntry[]>([]);
  const [rows, setRows] = useState<ReadonlyMap<string, PickSendRow>>(new Map());
  const [retrying, setRetrying] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const isBusy = phase === "sending" || retrying.size > 0;

  const open = () => {
    setPicked(entries);
    setRows(new Map());
    setRetrying(new Set());
    setError(null);
    setPhase("confirm");
    setIsOpen(true);
  };

  const confirm = () => {
    setPhase("sending");
    setError(null);
    startTransition(async () => {
      // A lost answer (the network, a server error) reads as nothing sent; the picks stay and can be sent again.
      const state = await send(picked.map((entry) => toPick(entry.group, entry.card))).catch((): SendPicksState => ({ status: "failed", message: sendCopy.failed }));
      if (state.status === "failed") {
        setError(state.message);
        setPhase("confirm");
        return;
      }
      setRows(new Map(state.results.map((row) => [row.key, row])));
      setPhase("done");
    });
  };

  const retry = (entry: PlanNextEntry) => {
    const key = getEntryKey(entry);
    setRetrying((current) => new Set([...current, key]));
    startTransition(async () => {
      const state = await send([toPick(entry.group, entry.card)]).catch((): SendPicksState => ({ status: "failed", message: sendCopy.failed }));
      const row: PickSendRow = state.status === "failed" ? { key, status: "failed", message: state.message } : (state.results[0] ?? { key, status: "failed", message: sendCopy.failed });
      setRows((current) => new Map([...current, [key, row]]));
      setRetrying((current) => new Set([...current].filter((candidate) => candidate !== key)));
    });
  };

  return (
    <>
      <Button
        type="button"
        size="touch"
        className={`w-full ${CONTROL_SIZE}`}
        disabled={entries.length === 0}
        onClick={open}
        aria-haspopup="dialog"
        data-send-picks=""
      >
        <Rocket aria-hidden="true" />
        {sendCopy.button}
      </Button>
      <AlertDialog open={isOpen} onOpenChange={(next) => !isBusy && setIsOpen(next)}>
        <AlertDialogContent data-send-dialog={phase}>
          <AlertDialogHeader>
            <AlertDialogTitle>{sendCopy.question}</AlertDialogTitle>
            <AlertDialogDescription>{sendCopy.hint}</AlertDialogDescription>
          </AlertDialogHeader>
          {/* A long list scrolls inside: the theme's alert dialog has no scrolling body yet (SOFTURE/AI#1628). */}
          <div className="grid max-h-80 min-w-0 gap-4 overflow-y-auto" role="group" aria-label={sendCopy.listLabel}>
            {groupByProject(picked).map((project) => (
              <section key={project.projectName} className="grid min-w-0 gap-2" data-send-project={project.projectName}>
                <h3 className="min-w-0 break-words text-ui-medium">{project.projectName}</h3>
                <ul className="grid min-w-0 gap-2" aria-label={fillMessage(sendCopy.projectLabel, { project: project.projectName })}>
                  {project.entries.map((entry) => {
                    const key = getEntryKey(entry);
                    const row = rows.get(key);
                    return (
                      <li key={key} className="min-w-0" data-send-item={entry.card.id} data-send-status={row?.status ?? "waiting"}>
                        <ItemIdColumns id={entry.card.id} title={<span className="line-clamp-2 text-small">{entry.card.outcome ?? entry.group.title}</span>}>
                          <ResultLine id={entry.card.id} row={row} isRetrying={retrying.has(key)} copy={sendCopy} onRetry={() => retry(entry)} />
                        </ItemIdColumns>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          <div role="status" aria-live="polite">
            {error === null ? null : <FieldError>{error}</FieldError>}
          </div>
          <AlertDialogFooter>
            {phase === "done" ? (
              <AlertDialogCancel size="touch" className={CONTROL_SIZE} disabled={isBusy}>
                {sendCopy.close}
              </AlertDialogCancel>
            ) : (
              <>
                <AlertDialogCancel size="touch" className={CONTROL_SIZE} disabled={isBusy}>
                  {sendCopy.cancel}
                </AlertDialogCancel>
                <Button type="button" size="touch" className={CONTROL_SIZE} disabled={isBusy} onClick={confirm} data-send-confirm="">
                  {phase === "sending" ? sendCopy.sending : sendCopy.send}
                </Button>
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
