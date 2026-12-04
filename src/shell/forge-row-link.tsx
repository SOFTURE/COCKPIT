// The one look of a list row that opens a page on the forge (a run, a pull request, a release, an issue), BD-2: spread
// into the theme's `ListEntry`, it opens a new tab without a referrer, draws the GitHub mark where an in-app row draws
// its chevron, and tells assistive technology that the row leaves COCKPIT. Every forge row goes through it.
import { GitHubIcon, type ListEntryProps } from "@softure-ai/theme-notion";

/** The `ListEntry` props of a row that opens `href` on the forge; `hint` is the app's "opens GitHub in a new tab". */
export function getForgeRowLink(href: string, hint: string): Pick<ListEntryProps, "href" | "external"> {
  return { href, external: { icon: <GitHubIcon />, hint } };
}
