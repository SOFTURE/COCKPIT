// Polish language data: how a project that writes its owner entries in Polish says that work waits for a release, that
// a step comes after or before one, and where a second action starts. The English forms stand next to the rules that use
// them (release-status.ts, owner-entries.ts).

export const RELEASE_WAIT_PATTERN_PL = /(?:czeka|czekają) na wydanie\.?$/i;
export const RELEASE_ORDER_PATTERN_PL = /^(?:wydać i wdrożyć|wydaj i wdróż)(?!\p{L})/iu;
export const AFTER_RELEASE_PATTERN_PL = /(?<!\p{L})po (?:(?:tym|każdym|następnym) )?(?:wydaniu|wdrożeniu)(?!\p{L})/iu;
export const BEFORE_RELEASE_PATTERN_PL = /(?<!\p{L})przed (?:(?:tym|każdym|następnym) )?(?:wydaniem|wdrożeniem)(?!\p{L})/iu;
export const NEXT_ACTION_PATTERN_PL = /,? (?:a )?potem /i;
