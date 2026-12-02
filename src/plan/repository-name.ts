// A board column is narrow: a project shows by its repository's name; the full name is in the title and the details.

/** `owner/name` -> `name`. */
export function getRepositoryName(fullName: string): string {
  return fullName.split("/").at(-1) ?? fullName;
}
