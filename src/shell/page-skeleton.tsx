// What a screen shows while its server render runs (its `loading.tsx`, see app-loading.tsx): the app shell stays, and
// a skeleton of a page header and two sections fills the main area at once, so a click on its link answers at once.
import { Skeleton } from "@softure-ai/theme-notion";

export function PageSkeleton({ label }: { readonly label: string }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" data-page-skeleton className="grid w-full gap-6">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="grid gap-2">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <Skeleton aria-hidden="true" className="h-40 w-full" />
      <Skeleton aria-hidden="true" className="h-40 w-full" />
    </div>
  );
}
