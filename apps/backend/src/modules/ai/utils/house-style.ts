/** Appended to every system prompt: SitePilot's copy uses plain hyphens, and model text should read the same. */
export const HOUSE_STYLE = 'Never use em dashes (—). Use a comma, a colon, brackets or a plain hyphen instead.';

/**
 * Models still slip em dashes in now and then, so replies are cleaned as well: a spaced dash becomes a spaced
 * hyphen, and one between words becomes a comma, which reads correctly in both cases.
 */
export function withoutEmDashes(text: string): string {
  return text.replace(/\s+—\s+/g, ' - ').replace(/—/g, ', ').replace(/ ,/g, ',');
}
