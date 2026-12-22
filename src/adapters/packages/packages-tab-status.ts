// A project's status on its Packages tab (BD-4): ok when every SOFTURE package is at the newest version, nothing is
// held and the last package update neither failed nor is still open; attention when any of that is not so; unknown
// when its packages, a version of one or its last update could not be read.
import type { TabStatus } from "../../shell/grouped-tabs.ts";
import type { PackagesView } from "./packages-view.ts";
import { isBehind, isComparable } from "./versions.ts";

export function getPackagesTabStatus(view: PackagesView): TabStatus {
  if (view.kind !== "state") {
    return "unknown";
  }
  const { packages, held, update } = view.state;
  const isAnyBehind = packages.some((version) => isBehind(version.locked, version.latest));
  // An unreadable hold list (null) is not a held package: it says nothing either way.
  const isAnyHeld = held !== null && held.length > 0;
  const isUpdatePending = update.kind === "pull" && update.state === "open";
  if (isAnyBehind || isAnyHeld || isUpdatePending) {
    return "attention";
  }
  // A version that could not be read is not a current one.
  const isAnyUnread = update.kind === "unknown" || packages.some((version) => !isComparable(version.locked, version.latest));
  return isAnyUnread ? "unknown" : "ok";
}
