/**
 * Danish capitalised every noun until the 1948 spelling reform, and the user's sheet still does.
 * Modern Danish capitalises only proper names, so every other Danish form is lowercased when the words load.
 */
export function modernDanishCase(text: string, { properName }: { properName: boolean }): string {
  return properName ? text : text.toLocaleLowerCase('da');
}

/** In the sheet, proper names are the countries and continents: the rows of `countries_and_peoples` that are not "a …" or "an …". */
export const isProperName = (category: string, english: string): boolean =>
  category === 'countries_and_peoples' && !/^(a|an) /.test(english);
