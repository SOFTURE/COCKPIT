// Whether assistants may answer entries over MCP (FR-14). On unless `MCP_ALLOW_WRITES` is `0` (or `false`, `off`, `no`,
// which nobody writes to keep them on): an answer still needs a write token or an OAuth grant with write access, which
// the owner issues on purpose.
const OFF_VALUES: ReadonlySet<string> = new Set(["0", "false", "off", "no"]);

export function isMcpWritingAllowed(value: string | undefined): boolean {
  return !OFF_VALUES.has(value?.trim().toLowerCase() ?? "");
}
