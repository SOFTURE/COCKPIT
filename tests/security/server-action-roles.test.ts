// Every server action is a public endpoint (Next.js serves it to anyone who knows its id), so each one checks who asks
// before anything else. The admin's actions are listed here: moving one to every member, or a new action without a
// check, fails this test.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const APP_DIR = join(import.meta.dirname, "../../app");
const SOURCE_DIRS = [APP_DIR, join(import.meta.dirname, "../../src")];

const ADMIN_ACTIONS = [
  "(app)/actions/actions.ts runWorkflowAction",
  "(app)/projects/[owner]/[name]/actions.ts setHealthFolderAction",
  "(app)/projects/[owner]/[name]/actions.ts setProjectGroupAction",
  "(app)/routines/actions.ts addRoutineAction",
  "(app)/routines/actions.ts deleteRoutineAction",
  "(app)/routines/actions.ts replaceRoutineTokenAction",
  "(app)/routines/actions.ts setRoutineEnabledAction",
  "(app)/routines/actions.ts testRoutineAction",
  "(app)/settings/actions.ts addProjectGroupAction",
  "(app)/settings/actions.ts addRepositoryAction",
  "(app)/settings/actions.ts deleteProjectGroupAction",
  "(app)/settings/actions.ts refreshRepositoryListAction",
  "(app)/settings/actions.ts removeRepositoryAction",
  "(app)/settings/actions.ts renameProjectGroupAction",
  "(app)/settings/team/actions.ts removeMemberAction",
];

type Check = "admin" | "member" | "none";

/** What the action's first statement checks: `requireAdmin` (called, or handed to the rule as its check), a session, or nothing. */
function getCheck(firstStatement: string): Check {
  if (/await requireAdmin\(\)|\{ requireUser: requireAdmin,/.test(firstStatement)) {
    return "admin";
  }
  return /await requireUser\(\)/.test(firstStatement) ? "member" : "none";
}

function findSourceFiles(): string[] {
  return SOURCE_DIRS.flatMap((directory) =>
    readdirSync(directory, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
      .map((entry) => join(entry.parentPath, entry.name)),
  );
}

const parse = (path: string) => ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
const isServerDirective = (node: ts.Node) => ts.isExpressionStatement(node) && ts.isStringLiteral(node.expression) && node.expression.text === "use server";

/** Whether the file is an action file: the directive leads it, whatever comment stands above. */
function isActionFile(path: string): boolean {
  const [first] = parse(path).statements;
  return first !== undefined && isServerDirective(first);
}

/** Whether a function somewhere in the file is an action of its own: this reading would not see its check. */
function hasInlineAction(path: string): boolean {
  let found = false;
  const visit = (node: ts.Node): void => {
    found ||= ts.isBlock(node) && node.statements.some(isServerDirective);
    ts.forEachChild(node, visit);
  };
  visit(parse(path));
  return found;
}

function readActions(path: string): { readonly name: string; readonly check: Check }[] {
  const source = parse(path);
  const isExport = (statement: ts.Statement) =>
    ts.isExportDeclaration(statement) || ts.isExportAssignment(statement) || (ts.canHaveModifiers(statement) && (ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ?? false));
  return source.statements.filter(isExport).flatMap((declaration) => {
    // An action exported any other way (a const, a re-export) would escape this reading, so it counts as unchecked.
    if (!ts.isFunctionDeclaration(declaration)) {
      return [{ name: `${relative(APP_DIR, path)} ${declaration.getText(source).slice(0, 60)}`, check: "none" as const }];
    }
    const first = declaration.body?.statements[0];
    return [{ name: `${relative(APP_DIR, path)} ${declaration.name?.text ?? "default"}`, check: first === undefined ? ("none" as const) : getCheck(first.getText(source)) }];
  });
}

describe("server actions", () => {
  const withDirective = findSourceFiles().filter((path) => readFileSync(path, "utf8").includes("use server"));
  const actions = withDirective.filter(isActionFile).flatMap(readActions);

  it("live in action files only, never inside another function", () => {
    expect(withDirective.filter(hasInlineAction)).toEqual([]);
  });

  it("each check the session or the role in their first statement", () => {
    expect(actions.length).toBeGreaterThan(ADMIN_ACTIONS.length);
    expect(actions.filter((action) => action.check === "none").map((action) => action.name)).toEqual([]);
  });

  it("keep the admin's actions for admins", () => {
    expect(actions.filter((action) => action.check === "admin").map((action) => action.name).sort()).toEqual(ADMIN_ACTIONS);
  });
});
