// A text link that opens a page outside COCKPIT (Grafana's alert list, Explore) in a new tab without a referrer, with
// the external-link icon before its text: the one look of such links on Production and Monitoring.
import { ExternalLink } from "lucide-react";

export type ExternalTextLinkProps = { readonly href: string; readonly text: string } & Readonly<Record<`data-${string}`, string>>;

export function ExternalTextLink({ href, text, ...attributes }: ExternalTextLinkProps) {
  return (
    <a href={href} className="inline-flex shrink-0 items-center gap-1 text-small underline underline-offset-2" rel="noreferrer" target="_blank" {...attributes}>
      <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
      {text}
    </a>
  );
}
