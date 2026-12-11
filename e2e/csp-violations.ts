import type { Page } from "@playwright/test";

/** The page function the init script reports through; its name keeps clear of anything the app defines. */
const REPORT_BINDING = "__e2eReportCspViolation";

/**
 * Collects every Content-Security-Policy violation of the page, across its navigations, from the moment it is called:
 * the browser fires `securitypolicyviolation` on the document for each blocked script, style, image or connection
 * (the console line is not a Playwright console event). The list fills as the page reports.
 */
export async function watchCspViolations(page: Page): Promise<string[]> {
  const violations: string[] = [];
  await page.exposeFunction(REPORT_BINDING, (violation: string) => {
    violations.push(violation);
  });
  await page.addInitScript((binding) => {
    document.addEventListener("securitypolicyviolation", (event) => {
      const report = (window as unknown as Record<string, (violation: string) => Promise<void>>)[binding];
      void report?.(`${event.effectiveDirective} blocked ${event.blockedURI || "inline"} on ${event.documentURI} (${event.sourceFile}:${String(event.lineNumber)}:${String(event.columnNumber)})`);
    });
  }, REPORT_BINDING);
  return violations;
}
