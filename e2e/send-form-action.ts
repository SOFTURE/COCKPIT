import type { Page, Request } from "@playwright/test";
import { expect } from "@softure-ai/testing/playwright";

/** How long a press has to send its action before it counts as a press that submitted nothing. */
const ACTION_SENT_MS = 5_000;

/** A server action's request: a POST that names the action in its `next-action` header. */
function isServerActionRequest(request: Request): boolean {
  return request.method() === "POST" && request.headers()["next-action"] !== undefined;
}

export interface FormSubmission {
  /** Types the form's values, skipping a field that already holds its value; must leave every field filled. */
  readonly fill: () => Promise<void>;
  /** Presses the form's submit button. */
  readonly press: () => Promise<void>;
}

/**
 * Fills a form and presses its submit button until the press sends the form's server action, then waits until the
 * action has answered. Text typed before hydration is lost, and so is text typed just before the header's refresh at
 * the end of another spec's scan re-renders the form; the emptied required field then blocks the submit and no
 * action goes out. A press that sends nothing within 5 s is such a press, so the form is filled and pressed again;
 * once an action is sent it is never sent again. The answer streams the page's new render, which under parallel
 * workers takes longer than an assertion's 5 s, so it is awaited without a bound of its own.
 */
export async function sendFormAction(page: Page, { fill, press }: FormSubmission): Promise<void> {
  let sent: Request | undefined;
  await expect(async () => {
    await fill();
    const sending = page.waitForRequest(isServerActionRequest, { timeout: ACTION_SENT_MS });
    await press();
    sent = await sending;
  }).toPass();
  if (sent === undefined) {
    throw new Error("The form sent no action");
  }
  const response = await sent.response();
  await response?.finished();
}
