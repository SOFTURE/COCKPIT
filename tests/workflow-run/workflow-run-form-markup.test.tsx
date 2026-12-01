// The Actions page's run form (WD-1, moved out of Broadcast): a title, the workflow field reading the projects'
// workflows, the projects, and a send that stays off until a workflow is picked; no message field.
import { TooltipProvider } from "@softure-ai/theme-notion";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { INITIAL_BROADCAST_FORM_STATE } from "../../src/broadcast/broadcast-form-state.ts";
import { createGroupCollator, groupProjects } from "../../src/projects/group-projects.ts";
import { WorkflowRunForm } from "../../src/workflow-run/workflow-run-form.tsx";

const PROJECTS = [
  { key: "example-org/relay-app", fullName: "example-org/relay-app", groupId: null },
  { key: "example-org/relay-web", fullName: "example-org/relay-web", groupId: null },
];

function render(locale: "en" | "pl" = "en"): string {
  const messages = getMessages(locale);
  return renderToStaticMarkup(
    <TooltipProvider>
      <WorkflowRunForm
        copy={messages.broadcast}
        actionsCopy={messages.actions}
        runId="r-1"
        sections={groupProjects(PROJECTS, [], { collator: createGroupCollator(locale) })}
        action={() => Promise.resolve(INITIAL_BROADCAST_FORM_STATE)}
      />
    </TooltipProvider>,
  );
}

describe("WorkflowRunForm", () => {
  it("carries the run's id, a title and the workflow field, and no message field", () => {
    const html = render();
    expect(html).toContain('name="broadcastId" value="r-1"');
    expect(html).toContain('name="title"');
    expect(html).toContain('placeholder="Weekly quality review"');
    expect(html).toContain("data-broadcast-workflow-field");
    expect(html).not.toContain('name="body"');
    expect(html).not.toContain("data-broadcast-kind-switch");
  });

  it("shows only the workflow field as loading while the workflows stream in, and keeps the send off", () => {
    const html = render();
    expect(html).toMatch(/<div role="status" aria-label="Reading the projects&#x27; workflows…" data-pending-field/);
    expect(html).toContain('name="title"');
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""[^>]*>Run workflow<\/button>/);
  });

  it("speaks Polish", () => {
    const html = render("pl");
    const messages = getMessages("pl");
    expect(html).toContain(`>${messages.actions.send}</button>`);
    expect(html).toContain(messages.broadcast.workflow.loading);
  });
});
