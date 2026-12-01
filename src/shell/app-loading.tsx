// The loading boundary of a screen (each list screen's `loading.tsx` re-exports it): a click on its link shows the app
// shell and a page skeleton at once while the screen's server render runs. A screen that answers 404 (a project, a
// roadmap, a run) has none above it: a boundary sends the page's headers before the page can say "not found".
import { getMessages } from "../../messages/index.ts";
import config from "../../softure.config.ts";
import { PageSkeleton } from "./page-skeleton.tsx";

export default function AppLoading() {
  return <PageSkeleton label={getMessages(config.locale).shell.pageLoading} />;
}
