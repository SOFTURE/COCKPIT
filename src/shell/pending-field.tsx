// The loader of one slow field (a select whose options stream in late): a skeleton the size of the control, with the
// field's loading text for screen readers. The rest of the screen stays usable meanwhile (see use-streamed-value.ts).
import { Skeleton } from "@softure-ai/theme-notion";

export function PendingField({ label }: { readonly label: string }) {
  return (
    <div role="status" aria-label={label} data-pending-field className="grid gap-1">
      <Skeleton aria-hidden="true" className="h-touch-target w-full md:h-8" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
