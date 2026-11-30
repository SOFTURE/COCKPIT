"use client";

// The typed inputs of a workflow broadcast (WD-2): one theme `Field` per input the chosen workflow declares — a text
// input for `string`/`number`/`environment`, a checkbox for `boolean`, a select of the options for `choice` — named by
// the input's key, marked when required, pre-filled with its default, its description as the hint, and a quiet note
// for an input some picked projects do not declare. Every value posts as `input.<key>`. Controlled: the form owns the
// values. Keys, descriptions and options come from the watched repositories and are shown as text only.
import { Checkbox, Field, FieldDescription, FieldLabel, FieldLegend, FieldSet, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@softure-ai/theme-notion";
import { useId } from "react";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { WORKFLOW_INPUT_FIELD_PREFIX, MAX_WORKFLOW_INPUT_LENGTH, type WorkflowInputField } from "./workflow-inputs.ts";

export interface WorkflowInputFieldsProps {
  readonly copy: AppMessages["broadcast"]["workflow"];
  readonly fields: readonly WorkflowInputField[];
  readonly values: Readonly<Record<string, string>>;
  readonly onValueChange: (key: string, value: string) => void;
}

/** The value a field shows: what the owner set, else its default, else empty (`false` for a boolean). */
export function getInputValue(field: WorkflowInputField, values: Readonly<Record<string, string>>): string {
  return values[field.key] ?? field.default ?? (field.type === "boolean" ? "false" : "");
}

/** Whether a required input is still empty, which keeps the send button off. */
export function hasMissingRequired(fields: readonly WorkflowInputField[], values: Readonly<Record<string, string>>): boolean {
  return fields.some((field) => field.required && getInputValue(field, values).trim() === "");
}

function InputLabel({ copy, field, htmlFor, className = "" }: { copy: WorkflowInputFieldsProps["copy"]; field: WorkflowInputField; htmlFor: string; className?: string }) {
  return (
    <FieldLabel htmlFor={htmlFor} className={`min-w-0 break-all ${className}`}>
      <code>{field.key}</code>
      {field.required ? <span className="text-small font-normal text-muted-foreground">{copy.required}</span> : null}
    </FieldLabel>
  );
}

export function WorkflowInputFields({ copy, fields, values, onValueChange }: WorkflowInputFieldsProps) {
  const baseId = useId();
  return (
    <FieldSet data-workflow-input-fields>
      <FieldLegend variant="label">{copy.inputsLabel}</FieldLegend>
      {fields.length === 0 ? <p className="text-small text-muted-foreground">{copy.noInputs}</p> : null}
      {fields.map((field) => {
        const id = `${baseId}-${field.key}`;
        const value = getInputValue(field, values);
        const name = `${WORKFLOW_INPUT_FIELD_PREFIX}${field.key}`;
        return (
          <Field key={field.key} data-workflow-input={field.key} data-workflow-input-type={field.type}>
            {field.type === "boolean" ? (
              <div className="flex min-h-touch-target min-w-0 items-center gap-2 md:min-h-row-height">
                <input type="hidden" name={name} value={value} />
                <Checkbox id={id} checked={value === "true"} onCheckedChange={(checked) => onValueChange(field.key, checked === true ? "true" : "false")} />
                {/* The label fills the row's height, so the whole row is the touch target. */}
                <InputLabel copy={copy} field={field} htmlFor={id} className="self-stretch" />
              </div>
            ) : field.type === "choice" ? (
              <>
                <InputLabel copy={copy} field={field} htmlFor={id} />
                <input type="hidden" name={name} value={value} />
                <Select value={value === "" ? undefined : value} onValueChange={(next) => onValueChange(field.key, next)} required={field.required}>
                  <SelectTrigger id={id} size="touch" className="w-full md:h-8">
                    <SelectValue placeholder={copy.choicePlaceholder} />
                  </SelectTrigger>
                  <SelectContent>
                    {/* The theme's select takes no empty value; an empty option cannot be picked here. */}
                    {field.options.filter((option) => option !== "").map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            ) : (
              <>
                <InputLabel copy={copy} field={field} htmlFor={id} />
                <Input
                  id={id}
                  name={name}
                  value={value}
                  onChange={(event) => onValueChange(field.key, event.target.value)}
                  inputMode={field.type === "number" ? "decimal" : undefined}
                  maxLength={MAX_WORKFLOW_INPUT_LENGTH}
                  required={field.required}
                  className="min-h-touch-target md:min-h-0"
                />
              </>
            )}
            {field.description === null || field.description === "" ? null : <FieldDescription>{field.description}</FieldDescription>}
            {field.missingIn.length === 0 ? null : (
              <FieldDescription data-workflow-input-missing>{fillMessage(copy.inputMissingIn, { names: field.missingIn.join(", ") })}</FieldDescription>
            )}
          </Field>
        );
      })}
    </FieldSet>
  );
}
