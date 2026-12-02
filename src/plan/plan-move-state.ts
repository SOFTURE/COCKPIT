// What a move on the Board (PL-2) answers: done, or refused with the words to show.
export type PlanMoveState = { readonly status: "moved" } | { readonly status: "failed"; readonly message: string };
