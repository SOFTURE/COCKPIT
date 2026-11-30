// What a confirm-and-send control of one cockpit issue shows after a send (Promote, Ask to repair): nothing yet, the
// issue it became, or why nothing was sent.
export type IssueFormState =
  | { readonly status: "idle" }
  | { readonly status: "sent"; readonly message: string; readonly issueUrl: string; readonly issueNumber: number }
  | { readonly status: "failed"; readonly message: string };

export const INITIAL_ISSUE_FORM_STATE: IssueFormState = { status: "idle" };
