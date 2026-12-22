// Inline markdown from a project's own files (roadmap fields, owner entries) as React nodes: `code`, **bold** and
// [links](https://...). Never HTML: anything else stays plain text, so untrusted text cannot inject markup.
import { Fragment, type ReactNode } from "react";
import { OutboundLink } from "./outbound-link.tsx";

// A link's text holds no `[` and its address is bounded, so a long run of either is read in linear time.
const TOKEN_RE = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^[\]]+)\]\((https?:\/\/[^\s)]{1,2000})\)/g;

export function renderInlineMarkdown(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN_RE)) {
    const index = match.index;
    if (index > last) {
      nodes.push(text.slice(last, index));
    }
    const key = String(index);
    if (match[1] !== undefined) {
      nodes.push(
        <code key={key} className="rounded-sm bg-muted px-1 py-0.5 font-mono text-code break-all">
          {match[1]}
        </code>,
      );
    } else if (match[2] !== undefined) {
      nodes.push(
        <strong key={key} className="font-semibold">
          {match[2]}
        </strong>,
      );
    } else if (match[4] !== undefined) {
      // BD-3: a link to the forge carries the GitHub mark, any other site the external-link icon.
      nodes.push(
        <OutboundLink key={key} href={match[4]}>
          {match[3]}
        </OutboundLink>,
      );
    }
    last = index + match[0].length;
  }
  if (last < text.length) {
    nodes.push(text.slice(last));
  }
  return nodes;
}

export function InlineMarkdown({ text }: { readonly text: string }) {
  return <Fragment>{renderInlineMarkdown(text)}</Fragment>;
}
