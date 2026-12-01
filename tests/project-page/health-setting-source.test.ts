// GH-2: the Source row of a project's Health settings says where its health comes from now; the setting wins over the
// last stored read until the next scan reads it.
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import type { HealthView } from "../../src/adapters/observability/health-view.ts";
import { describeHealthSettingSource } from "../../src/project-page/health-setting-source.ts";

const messages = getMessages("en");
const COPY = { settings: messages.projectSettings.health, health: messages.health };
const AUTOMATIC = { folderUid: null, isOff: false };
const ALERTS_URL = "https://grafana.example.test/alerting/list";
const healthy = (source: { kind: "set"; folderUid: string } | { kind: "file"; path: string } | { kind: "name" }, folderTitle: string): HealthView => ({
  kind: "healthy",
  rules: 2,
  origin: { source, folderTitle, alertsUrl: ALERTS_URL },
});

describe("describeHealthSettingSource", () => {
  it("names the folder and how it was found, as the last scan read it", () => {
    expect(describeHealthSettingSource(COPY, AUTOMATIC, healthy({ kind: "name" }, "alpha-app alerts"))).toBe("Folder alpha-app alerts, found by the repository name");
    expect(describeHealthSettingSource(COPY, AUTOMATIC, healthy({ kind: "file", path: "ops/grafana/rules.json" }, "Alpha"))).toBe(
      "Folder Alpha, from the rules file ops/grafana/rules.json",
    );
    expect(describeHealthSettingSource(COPY, { folderUid: "omega-alerts", isOff: false }, healthy({ kind: "set", folderUid: "omega-alerts" }, "Omega"))).toBe(
      "Folder Omega, set by hand",
    );
  });

  it("says health is off at once, whatever the last read was", () => {
    expect(describeHealthSettingSource(COPY, { folderUid: "omega-alerts", isOff: true }, healthy({ kind: "name" }, "alpha-app alerts"))).toBe("Off: this project shows no health.");
  });

  it("says a folder set by hand, or cleared, is read at the next scan", () => {
    expect(describeHealthSettingSource(COPY, { folderUid: "omega-alerts", isOff: false }, healthy({ kind: "name" }, "alpha-app alerts"))).toBe(
      "Folder omega-alerts, set by hand: read at the next scan.",
    );
    expect(describeHealthSettingSource(COPY, { folderUid: "other-alerts", isOff: false }, healthy({ kind: "set", folderUid: "omega-alerts" }, "Omega"))).toBe(
      "Folder other-alerts, set by hand: read at the next scan.",
    );
    expect(describeHealthSettingSource(COPY, AUTOMATIC, healthy({ kind: "set", folderUid: "omega-alerts" }, "Omega"))).toBe("Read at the next scan.");
  });

  it("names no folder found, or the reason a read failed", () => {
    expect(describeHealthSettingSource(COPY, AUTOMATIC, { kind: "none" })).toBe("No folder found: neither a rules file nor a folder named after the repository.");
    expect(describeHealthSettingSource(COPY, AUTOMATIC, { kind: "unknown", reason: "rules_invalid" })).toBe("Its alert rules file is not a valid rules file.");
    expect(describeHealthSettingSource(COPY, { folderUid: "omega-alerts", isOff: false }, { kind: "unknown", reason: "folder_empty" })).toBe(
      "The folder set by hand on its Settings holds no alert rule in the observability backend.",
    );
  });
});
