"use server";

// The inbox's answer action (FR-5, FR-16): the signed-in member's answer to one entry becomes one cockpit issue.
import { requireUser } from "@softure-ai/auth/next";
import { systemClock } from "@softure-ai/core";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fillMessage, getMessages } from "../../../../messages/index.ts";
import config from "../../../../softure.config.ts";
import { getDatabase } from "../../../../src/database.ts";
import { answerEntry, MAX_NOTE_LENGTH, type AnswerErrorCode } from "../../../../src/decisions/answer-entry.ts";
import type { AnswerFormState } from "../../../../src/inbox/answer-form-state.ts";
import { ANSWERS } from "../../../../src/inbox/answer-marker.ts";
import { getForgeClient } from "../../../../src/projects/forge-access.ts";
import { getWakeDependencies } from "../../../../src/routines/wake-access.ts";
import { getAnswererName } from "../../../../src/team/answerer-name.ts";

const answerFormSchema = z.object({
  repositoryKey: z.string().min(1).max(200),
  entryId: z.string().min(1).max(200),
  entryText: z.string().max(10_000),
  sameStepIds: z.array(z.string().min(1).max(200)).max(200),
  answer: z.enum(ANSWERS),
  // A longer note is refused by the rule with its own message.
  note: z.string().max(MAX_NOTE_LENGTH * 2).optional(),
});

/** The message key of each failure; the dictionary must hold every one, or this does not type-check. */
type AnswerErrorKey = AnswerErrorCode extends `decisions.${infer Key}` ? Key : never;

export async function answerEntryAction(_previous: AnswerFormState, formData: FormData): Promise<AnswerFormState> {
  const user = await requireUser();
  const copy = getMessages(config.locale).inbox;
  const parsed = answerFormSchema.safeParse({ ...Object.fromEntries(formData), sameStepIds: formData.getAll("sameStepId") });
  if (!parsed.success) {
    return { status: "failed", message: copy.errors.invalid_request };
  }
  const { db } = await getDatabase();
  const result = await answerEntry({
    db,
    client: getForgeClient(),
    clock: systemClock,
    userId: user.id,
    answeredByName: getAnswererName(user),
    repositoryKey: parsed.data.repositoryKey,
    entryId: parsed.data.entryId,
    entryText: parsed.data.entryText,
    sameStepIds: parsed.data.sameStepIds,
    answer: parsed.data.answer,
    note: parsed.data.note ?? null,
    wake: await getWakeDependencies(),
  });
  if (!result.ok) {
    // A refresh the page asked for just before this send can be rendered while the answer is claimed, showing the entry
    // as sending; the router applies it after this result. A refused claim is released now: this answer carries the
    // page's fresh render, applied last, so the entry is open again with this failure under its form (CI run
    // 46938596272). Only when the forge does not say whether the issue exists does the claim stay: the entry shows as
    // sending, and opens again after STALE_CLAIM_MS.
    revalidatePath("/", "layout");
    // Every code starts with `decisions.` (AnswerErrorCode).
    const key = result.error.slice("decisions.".length) as AnswerErrorKey;
    return { status: "failed", message: copy.errors[key] };
  }
  revalidatePath("/", "layout");
  const template = result.value.alreadyAnswered ? copy.alreadyAnswered : copy.answeredNow;
  return { status: "sent", message: fillMessage(template, { number: result.value.issueNumber }), issueUrl: result.value.issueUrl };
}
