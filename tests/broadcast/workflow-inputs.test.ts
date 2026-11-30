// WD-1: the inputs of a workflow broadcast, one key=value per line.
import { describe, expect, it } from "vitest";
import { formatWorkflowInputs, parseWorkflowInputs } from "../../src/broadcast/workflow-inputs.ts";

describe("parseWorkflowInputs", () => {
  it("reads nothing from empty text", () => {
    expect(parseWorkflowInputs("")).toEqual({ ok: true, value: {} });
    expect(parseWorkflowInputs("\n  \n")).toEqual({ ok: true, value: {} });
  });

  it("skips blank lines and keeps an = inside a value", () => {
    expect(parseWorkflowInputs("scope=all\n\n  query = a=b \r\nempty=")).toEqual({ ok: true, value: { scope: "all", query: "a=b", empty: "" } });
  });

  it("refuses a line without a key, naming its line", () => {
    expect(parseWorkflowInputs("scope=all\njust text")).toEqual({ ok: false, error: { kind: "invalid_line", line: 2 } });
    expect(parseWorkflowInputs("=value")).toEqual({ ok: false, error: { kind: "invalid_line", line: 1 } });
    expect(parseWorkflowInputs("two words=x")).toEqual({ ok: false, error: { kind: "invalid_line", line: 1 } });
  });

  it("refuses a duplicate key", () => {
    expect(parseWorkflowInputs("scope=all\nscope=some")).toEqual({ ok: false, error: { kind: "duplicate_key", key: "scope" } });
  });

  it("takes 10 inputs and refuses 11", () => {
    const lines = (count: number) => Array.from({ length: count }, (_, index) => `k${String(index)}=v`).join("\n");
    expect(parseWorkflowInputs(lines(10)).ok).toBe(true);
    expect(parseWorkflowInputs(lines(11))).toEqual({ ok: false, error: { kind: "too_many" } });
  });

  it("formats the inputs back as lines", () => {
    expect(formatWorkflowInputs({ scope: "all", query: "a=b" })).toBe("scope=all\nquery=a=b");
  });
});
