"use client";

// The Repository field on Settings with the token's repository list: the field shows at once, and the list is read
// from its route once the field is on screen (src/shell/use-client-read.ts), so neither Settings nor any link of the
// app waits for the forge. When the list was read, with its refresh, shows once the list is there.
import { Button } from "@softure-ai/theme-notion";
import { RotateCw } from "lucide-react";
import { useCallback, useState } from "react";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { useClientRead } from "../shell/use-client-read.ts";
import { AddRepositoryForm, type AddRepositoryFormState } from "./add-repository-form.tsx";
import { createTimeFormatter } from "./format-time.ts";
import type { RepositorySuggestions } from "./load-repository-suggestions.ts";
import { REPOSITORY_SUGGESTIONS_URL, repositorySuggestionsSchema } from "./repository-suggestions-route.ts";

/** Touch-sized on a phone, compact from md up (as Settings' other actions). */
const ACTION_SIZE = "md:h-7 md:px-2.5";

export interface RepositoryListFieldProps {
  readonly copy: AppMessages["repositories"];
  readonly locale: string;
  readonly timeZone: string;
  readonly addAction: (previous: AddRepositoryFormState, formData: FormData) => Promise<AddRepositoryFormState>;
  /** Reads the token's list from the forge again. */
  readonly refreshAction: () => Promise<void>;
}

const LOADING: RepositorySuggestions = { kind: "loading" };
const UNAVAILABLE: RepositorySuggestions = { kind: "unavailable" };

export function RepositoryListField({ copy, locale, timeZone, addAction, refreshAction }: RepositoryListFieldProps) {
  // A new version reads the list again: after a refresh, and after an add (the added name leaves the list).
  const [version, setVersion] = useState(0);
  const read = useClientRead(REPOSITORY_SUGGESTIONS_URL, repositorySuggestionsSchema, version);
  // The list is a convenience: when it cannot be read the person types `owner/name`, as without a token.
  const suggestions = read.status === "loaded" ? read.value : read.status === "failed" ? UNAVAILABLE : LOADING;
  const readAgain = useCallback(() => {
    setVersion((current) => current + 1);
  }, []);
  return (
    <div className="grid gap-2">
      <AddRepositoryForm copy={copy} suggestions={suggestions} action={addAction} onAdded={readAgain} />
      {suggestions.kind === "listed" ? (
        <form
          action={async () => {
            await refreshAction();
            readAgain();
          }}
          className="flex flex-wrap items-center gap-2 text-small text-muted-foreground"
        >
          <span>{fillMessage(copy.listReadAt, { time: createTimeFormatter(locale, timeZone)(suggestions.readAt) })}</span>
          <Button type="submit" variant="ghost" size="touch" className={ACTION_SIZE}>
            <RotateCw aria-hidden="true" />
            {copy.refreshList}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
