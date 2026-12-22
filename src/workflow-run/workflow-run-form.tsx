"use client";

// Running a workflow (WD-1..WD-3, on the Actions page): a title, a select of the watched projects' active workflows
// (read from their own route once the form is on screen: the form is usable at once, only the workflow field waits), a note naming the picked projects that lack it, one typed field per declared input
// (WD-2), and the projects in the shared `ProjectPicker`. Only workflows whose file takes `workflow_dispatch` are
// offered. The form carries the run's id from the page that showed it, so sending it twice is one run.
import {
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@softure-ai/theme-notion";
import { useActionState, useId, useState } from "react";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { FORM_CONTROL_SIZE } from "../broadcast/broadcast-form.tsx";
import { INITIAL_BROADCAST_FORM_STATE, type BroadcastFormState } from "../broadcast/broadcast-form-state.ts";
import { MAX_TITLE_LENGTH } from "../broadcast/broadcast-limits.ts";
import { getWorkflowChoices, type ProjectWorkflows } from "../broadcast/workflow-choices.ts";
import { WORKFLOW_LISTING_URL, workflowListingAnswerSchema } from "../broadcast/workflow-listing-route.ts";
import { hasMissingRequired, WorkflowInputFields } from "../broadcast/workflow-input-fields.tsx";
import { getWorkflowInputFields } from "../broadcast/workflow-inputs.ts";
import type { ProjectGroupSection } from "../projects/group-projects.ts";
import { PendingField } from "../shell/pending-field.tsx";
import { ProjectPicker, type PickerProject } from "../shell/project-picker.tsx";
import { countPicked } from "../shell/project-picks.ts";
import { submitKeptForm } from "../shell/submit-kept-form.ts";
import { useClientRead } from "../shell/use-client-read.ts";

export interface WorkflowRunFormProps {
  readonly copy: AppMessages["broadcast"];
  readonly actionsCopy: AppMessages["actions"];
  readonly runId: string;
  /** The watched projects in the owner's groups, as `groupProjects` lays them out (No group last). */
  readonly sections: readonly ProjectGroupSection<PickerProject>[];
  readonly action: (previous: BroadcastFormState, formData: FormData) => Promise<BroadcastFormState>;
}

type Listing = { readonly status: "loading" | "failed" } | { readonly status: "loaded"; readonly projects: readonly ProjectWorkflows[] };

/** The projects' workflows, read from their route once the form is on screen; no forge access reads as failed. */
function useListing(): Listing {
  const read = useClientRead(WORKFLOW_LISTING_URL, workflowListingAnswerSchema);
  if (read.status !== "loaded") {
    return read;
  }
  return read.value.projects === null ? { status: "failed" } : { status: "loaded", projects: read.value.projects };
}

export function WorkflowRunForm({ copy, actionsCopy, runId, sections, action }: WorkflowRunFormProps) {
  const allKeys = sections.flatMap((section) => section.projects.map((project) => project.key));
  const [state, formAction, isPending] = useActionState(action, INITIAL_BROADCAST_FORM_STATE);
  const [title, setTitle] = useState("");
  const [workflowPath, setWorkflowPath] = useState<string | null>(null);
  const [inputValues, setInputValues] = useState<Readonly<Record<string, string>>>({});
  const listing = useListing();
  const [picked, setPickedKeys] = useState<ReadonlySet<string>>(() => new Set(allKeys));
  const titleId = useId();
  const workflowId = useId();
  const resultId = useId();

  // Counted against the projects shown now, so a key left over from an earlier list never counts.
  const pickedCount = countPicked(allKeys, picked);
  const choices = listing.status === "loaded" ? getWorkflowChoices(listing.projects, picked, workflowPath) : null;
  const isWorkflowChosen = workflowPath !== null && choices !== null && choices.choices.some((choice) => choice.path === workflowPath);
  const inputFields = isWorkflowChosen && listing.status === "loaded" ? getWorkflowInputFields(listing.projects, picked, workflowPath) : [];
  const isWorkflowReady = isWorkflowChosen && !hasMissingRequired(inputFields, inputValues);

  /** Picks a workflow; its inputs start again from their defaults. */
  const pickWorkflow = (path: string) => {
    setWorkflowPath(path);
    setInputValues({});
  };

  return (
    <form action={formAction} onSubmit={submitKeptForm(formAction)} className="grid grid-cols-1 gap-4" aria-describedby={resultId}>
      <input type="hidden" name="broadcastId" value={runId} />
      <Field>
        <FieldLabel htmlFor={titleId}>{copy.titleLabel}</FieldLabel>
        <Input
          id={titleId}
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={actionsCopy.titlePlaceholder}
          maxLength={MAX_TITLE_LENGTH}
          required
          className="min-h-touch-target md:min-h-0"
        />
      </Field>
      <Field data-broadcast-workflow-field>
        <FieldLabel htmlFor={workflowId}>{copy.workflow.label}</FieldLabel>
        {workflowPath === null ? null : <input type="hidden" name="workflow" value={workflowPath} />}
        {listing.status === "loading" ? (
          <PendingField label={copy.workflow.loading} />
        ) : choices === null ? (
          <p className="text-small text-muted-foreground" role="status">
            {copy.workflow.loadFailed}
          </p>
        ) : choices.choices.length === 0 ? (
          <p className="text-small text-muted-foreground">{copy.workflow.none}</p>
        ) : (
          <Select value={workflowPath ?? ""} onValueChange={pickWorkflow}>
            <SelectTrigger id={workflowId} size="touch" className="w-full md:h-8" data-broadcast-workflow-select>
              <SelectValue placeholder={copy.workflow.placeholder} />
            </SelectTrigger>
            <SelectContent>
              {choices.choices.map((choice) => (
                <SelectItem key={choice.path} value={choice.path}>
                  {fillMessage(copy.workflow.option, { name: choice.name, path: choice.path })}
                  {" · "}
                  {fillMessage(copy.workflow.inProjects, { count: choice.pickedCount, total: pickedCount })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <FieldDescription>{copy.workflow.ref}</FieldDescription>
        {choices === null || choices.missing.length === 0 ? null : (
          <p className="text-small text-muted-foreground" data-broadcast-workflow-missing>
            {fillMessage(copy.workflow.missing, { names: choices.missing.join(", ") })}
          </p>
        )}
        {choices === null || choices.unreadable.length === 0 ? null : (
          <p className="text-small text-muted-foreground" data-broadcast-workflow-unreadable>
            {fillMessage(copy.workflow.unreadable, { names: choices.unreadable.join(", ") })}
          </p>
        )}
        {choices?.notRunnable.map((file) => (
          <p key={file.path} className="break-all text-small text-muted-foreground" data-broadcast-workflow-not-runnable>
            {fillMessage(copy.workflow.notRunnable, { path: file.path, names: file.projects.join(", ") })}
          </p>
        ))}
      </Field>
      {isWorkflowChosen ? (
        <WorkflowInputFields
          copy={copy.workflow}
          fields={inputFields}
          values={inputValues}
          onValueChange={(key, value) => setInputValues((current) => ({ ...current, [key]: value }))}
        />
      ) : null}
      <ProjectPicker copy={copy} sections={sections} picked={picked} onPickedChange={setPickedKeys} />
      <p className="text-small text-muted-foreground">{copy.workflow.confirmHint}</p>
      <div>
        <Button type="submit" size="touch" className={FORM_CONTROL_SIZE} disabled={isPending || pickedCount === 0 || !isWorkflowReady}>
          {isPending ? actionsCopy.sending : actionsCopy.send}
        </Button>
      </div>
      <div id={resultId} role="status" aria-live="polite">
        {state.status === "failed" ? <FieldError>{state.message}</FieldError> : null}
      </div>
    </form>
  );
}
