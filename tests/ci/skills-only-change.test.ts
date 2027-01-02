import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findOtherChange } from "../../scripts/ci-scope/is-skills-only-change.ts";

type Manifest = { dependencies: Record<string, string>; devDependencies: Record<string, string>; scripts?: Record<string, string> };

function getManifest(skills: string, overrides: Partial<Manifest> = {}): Manifest {
  return { dependencies: { next: "^16.0.0" }, devDependencies: { "@softure-ai/skills": skills, vitest: "^5.0.0" }, ...overrides };
}

function getLockfile(version: string, skills: Record<string, unknown> = {}, packages: Record<string, unknown> = {}) {
  return {
    lockfileVersion: 3,
    packages: {
      "": getManifest(`^${version}`),
      "node_modules/@softure-ai/skills": {
        version,
        resolved: `https://registry.npmjs.org/@softure-ai/skills/-/skills-${version}.tgz`,
        integrity: `sha512-${version}`,
        dev: true,
        hasInstallScript: true,
        ...skills,
      },
      "node_modules/next": { version: "16.0.0" },
      ...packages,
    },
  };
}

/** Changed files with their text before and after; an object is written as JSON. */
function findOther(files: Record<string, [before: unknown, after: unknown]>): string | null {
  const toText = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));
  return findOtherChange({
    changedFiles: Object.keys(files),
    readFile: (side, path) => toText(files[path]?.[side === "before" ? 0 : 1]),
  });
}

describe("skills-only change", () => {
  it("accepts a skills bump with its pins, rules and context", () => {
    const pin = (version: string) => `run: npx --package @softure-ai/skills@${version} softure-skills doctor\n`;
    expect(
      findOther({
        ".claude/skills/softure-plan/SKILL.md": ["", ""],
        ".claude/softure-skills.json": ["", ""],
        ".github/workflows/ci.yml": [pin("0.1.0"), pin("0.2.0")],
        ".github/workflows/ci-usage.yml": [pin("0.1.0"), pin("0.2.0")],
        ".github/workflows/roadmap-sync.yml": [pin("0.1.0"), pin("0.2.0")],
        "AGENTS.md": ["", ""],
        "context/archive/2026-03-02-bump/change.md": ["", ""],
        "package.json": [getManifest("^0.1.0"), getManifest("^0.2.0")],
        "package-lock.json": [getLockfile("0.1.0"), getLockfile("0.2.0")],
      }),
    ).toBeNull();
  });

  it.each([
    "src/plan/plan-card.tsx",
    "scripts/ci-scope/is-skills-only-change.ts",
    ".github/workflows/deploy.yml",
    ".claude/settings.json",
    "docs/context/notes.md",
    "modules/AGENTS.md",
    "contexts.ts",
    "cli/package.json",
  ])("names %s as another change", (path) => {
    expect(findOther({ "AGENTS.md": ["", ""], [path]: ["a", "b"] })).toBe(path);
  });

  const before = getManifest("^0.1.0");
  it.each<[string, unknown]>([
    ["another development package", getManifest("^0.2.0", { devDependencies: { "@softure-ai/skills": "^0.2.0", vitest: "^5.1.0" } })],
    ["a runtime package", getManifest("^0.2.0", { dependencies: { next: "^16.1.0" } })],
    ["a script", getManifest("^0.2.0", { scripts: { build: "next build" } })],
    ["the skills from another source", getManifest("github:someone/skills")],
    ["the skills under an alias", getManifest("npm:other@1.0.0")],
    ["the skills removed", { ...before, devDependencies: { vitest: "^5.0.0" } }],
    ["text that is not JSON", "{"],
  ])("refuses package.json with %s", (_case, after) => {
    expect(findOther({ "package.json": [before, after] })).toBe("package.json");
  });

  it.each<[string, unknown]>([
    ["another package's version", getLockfile("0.2.0", {}, { "node_modules/next": { version: "16.1.0" } })],
    ["a new package", getLockfile("0.2.0", {}, { "node_modules/extra": { version: "1.0.0" } })],
    ["a new dependency of the skills", getLockfile("0.2.0", { dependencies: { extra: "^1.0.0" } })],
    ["the skills from another host", getLockfile("0.2.0", { resolved: "https://packages.example.test/skills-0.2.0.tgz" })],
    ["the tarball of another version", getLockfile("0.2.0", { resolved: "https://registry.npmjs.org/@softure-ai/skills/-/skills-0.3.0.tgz" })],
    ["no integrity", getLockfile("0.2.0", { integrity: undefined })],
    ["text that is not JSON", ""],
  ])("refuses package-lock.json with %s", (_case, after) => {
    expect(findOther({ "package-lock.json": [getLockfile("0.1.0"), after] })).toBe("package-lock.json");
  });

  it("refuses a workflow that changes more than the pinned version", () => {
    const path = ".github/workflows/ci.yml";
    const pin = "npx --package @softure-ai/skills@0.1.0 doctor";
    expect(findOther({ [path]: [pin, "npx --package @softure-ai/skills@0.2.0 doctor || true"] })).toBe(path);
    expect(findOther({ [path]: [pin, "npx --package @softure-ai/skills@latest doctor"] })).toBe(path);
    expect(findOther({ [path]: [pin, "npx --package @softure-ai/skills@0.2.0-beta.1 doctor"] })).toBe(path);
  });

  it("knows every workflow that pins the skills, so a bump of them stays a skills bump", () => {
    const folder = ".github/workflows";
    const pinning = readdirSync(folder).filter((file) => readFileSync(`${folder}/${file}`, "utf8").includes("@softure-ai/skills@"));
    expect(pinning).toContain("ci.yml");
    for (const file of pinning) {
      const path = `${folder}/${file}`;
      const text = readFileSync(path, "utf8");
      expect(findOther({ [path]: [text, text.replaceAll(/(@softure-ai\/skills@)\d+\.\d+\.\d+/g, "$1999.0.0")] })).toBeNull();
    }
  });

  it("keeps the words of the skills, the rules and context/ out of the app's stylesheet", () => {
    const css = readFileSync("app/globals.css", "utf8");
    for (const path of ["../.claude", "../AGENTS.md", "../context"]) expect(css).toContain(`@source not "${path}";`);
  });
});
