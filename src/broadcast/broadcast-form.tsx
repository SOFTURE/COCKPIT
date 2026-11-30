"use client";

// Writing a broadcast (CV-1): a title, the message, and the projects it goes to (every watched one picked at first).
// The form carries the broadcast's id from the page that showed it, so sending it twice is one broadcast. The projects
// sit in the owner's groups (CT-34) in the shared `ProjectPicker` (CT-38). A kind switch at the top (WD-1) turns the
// message into a workflow to dispatch: a select of the watched projects' active workflows (read when the owner first
// switches), a note naming the picked projects that lack it, and the inputs. Only workflows whose file takes
// `workflow_dispatch` are offered, and the inputs are one typed field per declared input (WD-2).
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
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@softure-ai/theme-notion";
import { useActionState, useId, useState, useTransition } from "react";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { BroadcastKind } from "../../modules/projects/broadcasts.ts";
import type { ProjectGroupSection } from "../projects/group-projects.ts";
import { ProjectPicker, type PickerProject } from "../shell/project-picker.tsx";
import { countPicked } from "../shell/project-picks.ts";
import { INITIAL_BROADCAST_FORM_STATE, type BroadcastFormState } from "./broadcast-form-state.ts";
import { MAX_BODY_LENGTH, MAX_TITLE_LENGTH } from "./broadcast-limits.ts";
import { getWorkflowChoices, type ProjectWorkflows } from "./workflow-choices.ts";
import { hasMissingRequired, WorkflowInputFields } from "./workflow-input-fields.tsx";
import { getWorkflowInputFields } from "./workflow-inputs.ts";

export type BroadcastFormProject = PickerProject;

export interface BroadcastFormProps {
  readonly copy: AppMessages["broadcast"];
  readonly broadcastId: string;
  /** The watched projects in the owner's groups, as `groupProjects` lays them out (No group last). */
  readonly sections: readonly ProjectGroupSection<BroadcastFormProject>[];
  readonly action: (previous: BroadcastFormState, formData: FormData) => Promise<BroadcastFormState>;
  /** Reads every watched project's workflows (WD-1); null when COCKPIT has no forge access. */
  readonly listWorkflows: () => Promise<ProjectWorkflows[] | null>;
}

// 44 px on a phone, the theme's 28 px control from md up (as on Settings).
const CONTROL_SIZE = "md:h-7 md:px-2.5";

type Listing = { readonly status: "idle" | "loading" | "failed" } | { readonly status: "loaded"; readonly projects: readonly ProjectWorkflows[] };

function isKind(value: string): value is BroadcastKind {
  return value === "issue" || value === "workflow";
}

export function BroadcastForm({ copy, broadcastId, sections, action, listWorkflows }: BroadcastFormProps) {
  const allKeys = sections.flatMap((section) => section.projects.map((project) => project.key));
  const [state, formAction, isPending] = useActionState(action, INITIAL_BROADCAST_FORM_STATE);
  const [kind, setKind] = useState<BroadcastKind>("issue");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [workflowPath, setWorkflowPath] = useState<string | null>(null);
  const [inputValues, setInputValues] = useState<Readonly<Record<string, string>>>({});
  const [listing, setListing] = useState<Listing>({ status: "idle" });
  const [, startListing] = useTransition();
  const [picked, setPickedKeys] = useState<ReadonlySet<string>>(() => new Set(allKeys));
  const titleId = useId();
  const bodyId = useId();
  const workflowId = useId();
  const resultId = useId();

  /** Switches the kind; the first switch to "Run workflow" reads the projects' workflows. */
  const switchKind = (value: string) => {
    if (!isKind(value)) {
      return;
    }
    setKind(value);
    if (value !== "workflow" || listing.status !== "idle") {
      return;
    }
    setListing({ status: "loading" });
    startListing(async () => {
      try {
        const projects = await listWorkflows();
        setListing(projects === null ? { status: "failed" } : { status: "loaded", projects });
      } catch {
        // The action failed (the server logged why); the form says so and offers no workflow.
        setListing({ status: "failed" });
      }
    });
  };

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
    <form action={formAction} className="grid grid-cols-1 gap-4" aria-describedby={resultId}>
      <input type="hidden" name="broadcastId" value={broadcastId} />
      <input type="hidden" name="kind" value={kind} />
      <Field>
        <FieldLabel id={`${titleId}-kind`}>{copy.kind.label}</FieldLabel>
        <Tabs value={kind} onValueChange={switchKind}>
          <TabsList aria-labelledby={`${titleId}-kind`} size="touch" className="w-full md:w-fit" data-broadcast-kind-switch>
            <TabsTrigger value="issue" size="touch" className="flex-1 md:flex-none">
              {copy.kind.message}
            </TabsTrigger>
            <TabsTrigger value="workflow" size="touch" className="flex-1 md:flex-none">
              {copy.kind.workflow}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <FieldDescription data-broadcast-kind-hint>{kind === "workflow" ? copy.workflow.composeHint : copy.kind.messageHint}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor={titleId}>{copy.titleLabel}</FieldLabel>
        <Input
          id={titleId}
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={copy.titlePlaceholder}
          maxLength={MAX_TITLE_LENGTH}
          required
          className="min-h-touch-target md:min-h-0"
        />
      </Field>
      {kind === "issue" ? (
        <Field>
          <FieldLabel htmlFor={bodyId}>{copy.bodyLabel}</FieldLabel>
          <Textarea
            id={bodyId}
            name="body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={copy.bodyPlaceholder}
            maxLength={MAX_BODY_LENGTH}
            rows={6}
            required
          />
        </Field>
      ) : (
        <>
          <Field data-broadcast-workflow-field>
            <FieldLabel htmlFor={workflowId}>{copy.workflow.label}</FieldLabel>
            {workflowPath === null ? null : <input type="hidden" name="workflow" value={workflowPath} />}
            {choices === null ? (
              <p className="text-small text-muted-foreground" role="status">
                {listing.status === "failed" ? copy.workflow.loadFailed : copy.workflow.loading}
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
        </>
      )}
      <ProjectPicker copy={copy} sections={sections} picked={picked} onPickedChange={setPickedKeys} />
      <p className="text-small text-muted-foreground">{kind === "issue" ? copy.confirmHint : copy.workflow.confirmHint}</p>
      <div>
        <Button
          type="submit"
          size="touch"
          className={CONTROL_SIZE}
          disabled={isPending || pickedCount === 0 || (kind === "workflow" && !isWorkflowReady)}
        >
          {isPending ? copy.sending : copy.send}
        </Button>
      </div>
      <div id={resultId} role="status" aria-live="polite">
        {state.status === "failed" ? <FieldError>{state.message}</FieldError> : null}
      </div>
    </form>
  );
}
