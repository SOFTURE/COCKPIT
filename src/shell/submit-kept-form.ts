// Submitting a form that keeps what the member entered when the action refuses it.
import { startTransition, type FormEvent } from "react";

/**
 * A form's `onSubmit` that runs its action by hand. React resets a form after `<form action>` ends, a refusal included,
 * and the theme's checkboxes and selects follow that reset back to their first state: the picked projects and the
 * typed fields would be lost, and the next send would go to projects the member had cleared. Keep `action` on the form
 * too, so a submit before the page is interactive still reaches the server.
 */
export function submitKeptForm(formAction: (formData: FormData) => void): (event: FormEvent<HTMLFormElement>) => void {
  return (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  };
}
