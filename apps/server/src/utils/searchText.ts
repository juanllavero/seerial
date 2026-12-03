/**
 * Name of the SQL function registered on every SQLite connection that folds text for search:
 * lower case and without diacritics, so "amelie" matches "Amélie" and "pokemon" matches "Pokémon".
 */
export const SEARCH_FOLD_SQL_FUNCTION = 'seerial_fold';

/** Lower case, strip diacritics and collapse whitespace. */
export function foldSearchText(value: string | null | undefined): string {
  if (!value) return '';

  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
