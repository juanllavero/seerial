/** What the name of an extra file says about it. */
export interface ExtraFileName {
  title: string;
  subtitle?: string;
  year?: number;
}

const YEAR = '(?:19|20)\\d{2}';
/** A year between parentheses, with nothing else inside */
const WRAPPED_YEAR = new RegExp(`\\(\\s*(${YEAR})\\s*\\)`);
/** A year as a word of its own (not part of "1920x1080") */
const BARE_YEAR = new RegExp(`(?<![\\p{L}\\p{N}])${YEAR}(?![\\p{L}\\p{N}])`, 'u');

/** Takes the year between parentheses out of the text. */
function extractWrappedYear(text: string): { text: string; year?: number } {
  const wrapped = WRAPPED_YEAR.exec(text);
  if (wrapped) {
    const rest = text.replace(wrapped[0], ' ').replace(/\s+/g, ' ').trim();
    return { text: rest, year: Number(wrapped[1]) };
  }

  return { text };
}

/** In a subtitle a year without parentheses is the date too, and stays in the text. */
function extractSubtitleYear(text: string): { text: string; year?: number } {
  const wrapped = extractWrappedYear(text);
  if (wrapped.year) return wrapped;

  const bare = BARE_YEAR.exec(text);
  return { text, year: bare ? Number(bare[0]) : undefined };
}

/**
 * Reads the name of an extra, without its extension and type suffix: "Title - Subtitle". With
 * three sections or more the first one is the artist and is left out. The year of the file is the
 * one of the subtitle, or else the one between parentheses in the title: a number in the name of a
 * song is not a date. Without any other subtitle, the year is the subtitle.
 */
export function parseExtraFileName(name: string): ExtraFileName {
  let sections = name
    .split(' - ')
    .map((section) => section.trim())
    .filter(Boolean);

  // A section that is only "(2025)" is not one more section: it is the date
  const onlyYear = sections.find((section) => WRAPPED_YEAR.exec(section)?.[0] === section);
  if (onlyYear) sections = sections.filter((section) => section !== onlyYear);

  if (sections.length >= 3) sections = sections.slice(1);

  const title = extractWrappedYear(sections[0] ?? name.trim());
  const subtitle = extractSubtitleYear(sections.slice(1).join(' - '));
  const year =
    subtitle.year ?? title.year ?? (onlyYear ? extractWrappedYear(onlyYear).year : undefined);

  return {
    title: title.text || name.trim(),
    subtitle: subtitle.text || year?.toString(),
    year,
  };
}
