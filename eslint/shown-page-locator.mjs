// Lint rule `cockpit/shown-page-locator`: a locator built on a Page (or Frame) with CSS, text, label, placeholder, test
// id, alt text or title must be the direct argument of `shown(…)` from e2e/test.ts. Those locators also match inside a
// `[hidden]` subtree, such as the copy React keeps while it swaps a streamed segment in. `getByRole` skips hidden
// content, and a locator chained from a scoped parent (or passed as its `has`/`hasNot`) only searches inside it, so
// neither is checked.

const EXPOSED_METHODS = new Set(["locator", "getByText", "getByLabel", "getByPlaceholder", "getByTestId", "getByAltText", "getByTitle"]);
const PAGE_TYPES = new Set(["Page", "Frame"]);

/** Whether the type (or any member of a union) is Playwright's Page or Frame. */
function isPageType(type) {
  if (type.isUnion()) return type.types.some(isPageType);
  const name = type.getSymbol()?.getName() ?? type.aliasSymbol?.getName();
  return name !== undefined && PAGE_TYPES.has(name);
}

/** Whether the call is the `has` or `hasNot` of a locator's options: it is matched inside the outer locator only. */
function isRelativeFilter(call) {
  const parent = call.parent;
  return parent?.type === "Property" && parent.value === call && parent.key.type === "Identifier" && (parent.key.name === "has" || parent.key.name === "hasNot");
}

/** Whether the call is the first argument of `shown(…)`. */
function isWrappedInShown(call) {
  const parent = call.parent;
  return parent?.type === "CallExpression" && parent.callee.type === "Identifier" && parent.callee.name === "shown" && parent.arguments[0] === call;
}

export const shownPageLocator = {
  meta: {
    type: "problem",
    fixable: "code",
    docs: { description: "Page-level locators that can match hidden content go through shown()" },
    messages: {
      unscoped:
        "page.{{method}}(…) also matches inside a [hidden] subtree (React's streamed copy): wrap it in shown(…) from ./test.ts, or use getByRole.",
    },
    schema: [],
  },
  create(context) {
    const services = context.sourceCode.parserServices;
    if (!services?.program || !services.esTreeNodeToTSNodeMap) {
      throw new Error("cockpit/shown-page-locator needs type information (parserOptions.projectService)");
    }
    const checker = services.program.getTypeChecker();
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (callee.type !== "MemberExpression" || callee.computed || callee.property.type !== "Identifier") return;
        if (!EXPOSED_METHODS.has(callee.property.name)) return;
        if (isWrappedInShown(node) || isRelativeFilter(node)) return;
        const receiver = checker.getTypeAtLocation(services.esTreeNodeToTSNodeMap.get(callee.object));
        if (!isPageType(receiver)) return;
        context.report({
          node,
          messageId: "unscoped",
          data: { method: callee.property.name },
          fix: (fixer) => [fixer.insertTextBefore(node, "shown("), fixer.insertTextAfter(node, ")")],
        });
      },
    };
  },
};

export const cockpitE2ePlugin = { rules: { "shown-page-locator": shownPageLocator } };
