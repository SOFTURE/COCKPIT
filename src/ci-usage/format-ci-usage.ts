// Amounts, minutes and months of the CI cost as the screens write them.
export function createUsdFormatter(locale: string): (usd: number) => string {
  const format = new Intl.NumberFormat(locale, { style: "currency", currency: "USD", currencyDisplay: "code" });
  return (usd) => format.format(usd);
}

export function createMinutesFormatter(locale: string): (minutes: number) => string {
  const format = new Intl.NumberFormat(locale);
  return (minutes) => format.format(minutes);
}

/** `2027-01` as "January 2027". */
export function formatMonth(locale: string, month: string): string {
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
}
