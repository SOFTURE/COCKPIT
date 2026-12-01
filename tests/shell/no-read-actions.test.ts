// Reads never go through a server action: the router runs actions one at a time together with navigations, so a
// slow read there froze every link of the app (the Actions page's workflow list, 2026-12-01). A screen streams its
// slow data instead (src/shell/use-streamed-value.ts). This fails when an action file exports a read.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const APP_DIR = path.join(import.meta.dirname, "../../app");
const READ_NAME = /^export\s+async\s+function\s+((?:list|load|read|get|fetch|find)[A-Z]\w*)/gm;

function findActionFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return findActionFiles(full);
    }
    return /\.(ts|tsx)$/.test(entry.name) && readFileSync(full, "utf8").trimStart().startsWith('"use server"') ? [full] : [];
  });
}

describe("server actions", () => {
  const files = findActionFiles(APP_DIR);

  it("are found", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it("export no reads", () => {
    const reads = files.flatMap((file) => [...readFileSync(file, "utf8").matchAll(READ_NAME)].map((match) => `${path.relative(APP_DIR, file)}: ${match[1] ?? ""}`));
    expect(reads).toEqual([]);
  });
});
