import { describe, expect, it } from "vitest";
import { isSidebarOpenByDefault, SIDEBAR_STATE_COOKIE } from "../../src/shell/sidebar-state.ts";

describe("isSidebarOpenByDefault", () => {
  it("reads the design system's own cookie", () => {
    expect(SIDEBAR_STATE_COOKIE).toBe("sidebar_state");
  });

  it("folds the menu only for a kept false", () => {
    expect(isSidebarOpenByDefault("false")).toBe(false);
  });

  it("expands the menu with nothing kept, a kept true or an unknown value", () => {
    expect(isSidebarOpenByDefault(undefined)).toBe(true);
    expect(isSidebarOpenByDefault("true")).toBe(true);
    expect(isSidebarOpenByDefault("")).toBe(true);
    expect(isSidebarOpenByDefault("False")).toBe(true);
  });
});
