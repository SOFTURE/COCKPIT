import { softureVitestConfig } from "@softure-ai/testing";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  softureVitestConfig({ timeZone: "America/New_York" }),
  defineConfig({
    test: {
      include: ["tests/**/*.test.{ts,tsx}"],
      // The suite's module set is migrated once per run into a PGlite template before any worker starts, so no test hook
      // pays for it (issue #332, @softure-ai/db `createTemplateSetup`).
      globalSetup: ["./tests/support/test-template-setup.ts"],
      testTimeout: 30_000,
      // Hooks migrate databases too: the same budget, so a busy machine does not fail them first.
      hookTimeout: 30_000,
    },
  }),
);
