// Whether assistants may answer entries over MCP (FR-14). On when `MCP_ALLOW_WRITES` is unset or empty, or says so; any
// other value (`0`, `false`, `off`, a typo) turns it off, since nobody sets the switch to a word COCKPIT does not know to
// keep writes on. An answer still needs a write token or an OAuth grant with write access, which the owner issues on
// purpose.
const ON_VALUES: ReadonlySet<string> = new Set(["", "1", "true", "on", "yes"]);

export function isMcpWritingAllowed(value: string | undefined): boolean {
  return ON_VALUES.has(value?.trim().toLowerCase() ?? "");
}
