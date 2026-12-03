import nextVitals from "eslint-config-next/core-web-vitals";
import { createSoftureEslintConfig } from "@softure-ai/config/eslint";

/** Reads that answer once, with what the page shows at that instant: inside `toPass` or `expect.poll` they retry. */
const ONE_SHOT_READS = "^(allInnerTexts|allTextContents|boundingBox|count|evaluateAll|innerText|innerHTML|inputValue|isChecked|isDisabled|isEditable|isEnabled|isHidden|isVisible|textContent)$";
/** Inside a retrying block: `expect(async () => …).toPass()` or `expect.poll(() => …)`. */
const RETRYING = "CallExpression[callee.property.name='toPass'] *, CallExpression[callee.object.name='expect'][callee.property.name='poll'] *";
/** A reader helper (`read…`): it reads once by design, and its callers retry it. */
const READER = "FunctionDeclaration[id.name=/^read[A-Z]/] *";

// The e2e's guards against the race classes that made the suite flaky (change e2e-stable-by-isolation): every spec runs
// on e2e/test.ts (a server per worker, actions settled before navigation), never sleeps, and reads the page only
// through retrying assertions.
const e2eGuards = [
  {
    name: "cockpit/e2e-fixtures",
    files: ["e2e/**/*.ts"],
    ignores: ["e2e/test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "@playwright/test", importNames: ["test", "expect"], message: "Import test and expect from ./test.ts: it isolates the worker's server and settles actions before navigation." },
            { name: "@softure-ai/testing/playwright", importNames: ["test", "expect"], message: "Import test and expect from ./test.ts: it isolates the worker's server and settles actions before navigation." },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        { selector: "CallExpression[callee.property.name='waitForTimeout']", message: "No sleeps: wait for what the page shows (a web-first assertion, toPass or expect.poll)." },
        { selector: "CallExpression[callee.object.name='test'][callee.property.name='slow']", message: "No longer timeouts as a fix: make the test do less or wait for the right thing." },
        { selector: "Property[key.name='retries']", message: "No retries: a test that passes on the second try is a flaky test." },
        {
          selector: `CallExpression[callee.property.name=/${ONE_SHOT_READS}/]:not(${RETRYING}, ${READER})`,
          message: "A one-shot read sees the page at one instant: use a web-first assertion, or read inside toPass / expect.poll.",
        },
      ],
    },
  },
  // Playwright's fixture callback is named `use`, which the React hooks rule takes for a hook.
  { name: "cockpit/e2e-fixture-module", files: ["e2e/test.ts"], rules: { "react-hooks/rules-of-hooks": "off" } },
];

const config = [
  ...createSoftureEslintConfig({
    tsconfigRootDir: import.meta.dirname,
    extends: [...nextVitals],
    ignores: [".data/**", "test-results/**", ".claude/**"],
  }),
  ...e2eGuards,
];

export default config;
