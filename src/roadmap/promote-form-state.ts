// What a promote control shows after a send: the shared state of a confirm-and-send issue control.
import { INITIAL_ISSUE_FORM_STATE, type IssueFormState } from "../shell/issue-form-state.ts";

export type PromoteFormState = IssueFormState;

export const INITIAL_PROMOTE_FORM_STATE: PromoteFormState = INITIAL_ISSUE_FORM_STATE;
