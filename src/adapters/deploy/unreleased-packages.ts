// The SOFTURE packages whose installed version on the main branch differs from the last release's, from the two
// lockfiles.
import { PACKAGE_SCOPE } from "../packages/packages-state.ts";
import type { LockedPackages } from "../packages/read-lockfile.ts";
import type { UnreleasedPackage } from "./freshness-state.ts";

const INSTALL_FOLDER = "node_modules/";

/** Name to version of the SOFTURE packages installed at the top level; a workspace link has no version and is left out. */
function getScopedVersions(locked: LockedPackages): ReadonlyMap<string, string> {
  const versions = new Map<string, string>();
  for (const [path, entry] of Object.entries(locked)) {
    const name = path.slice(INSTALL_FOLDER.length);
    const version = entry.version?.trim() ?? "";
    if (path.startsWith(`${INSTALL_FOLDER}${PACKAGE_SCOPE}`) && !name.includes(`/${INSTALL_FOLDER}`) && version !== "") {
      versions.set(name, version);
    }
  }
  return versions;
}

export function getUnreleasedPackages(released: LockedPackages, current: LockedPackages): UnreleasedPackage[] {
  const before = getScopedVersions(released);
  const now = getScopedVersions(current);
  return [...new Set([...before.keys(), ...now.keys()])]
    .map((name) => ({ name, released: before.get(name) ?? null, current: now.get(name) ?? null }))
    .filter((entry) => entry.released !== entry.current)
    .sort((left, right) => left.name.localeCompare(right.name));
}
