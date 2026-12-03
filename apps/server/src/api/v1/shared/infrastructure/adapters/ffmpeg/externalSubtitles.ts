import fs from 'node:fs/promises';
import path from 'node:path';
import {
  EXTERNAL_SUBTITLE_ID_BASE,
  languageTagFromName,
  type SubtitleTrack,
} from '@seerial/domain';
import logger from '@/utils/logger';

/** Subtitle files a player can open on its own, with the codec ffprobe reports for each. */
const SUBTITLE_CODECS: Record<string, { codec: string; name: string; longName: string }> = {
  '.srt': { codec: 'SUBRIP', name: 'SRT', longName: 'SubRip subtitle' },
  '.ass': { codec: 'ASS', name: 'ASS', longName: 'ASS (Advanced SSA) subtitle' },
  '.ssa': { codec: 'SSA', name: 'SSA', longName: 'SSA (SubStation Alpha) subtitle' },
  '.vtt': { codec: 'WEBVTT', name: 'VTT', longName: 'WebVTT subtitle' },
  '.sup': {
    codec: 'HDMV_PGS_SUBTITLE',
    name: 'PGS',
    longName: 'HDMV Presentation Graphic Stream subtitles',
  },
};

/** Extensions (with the dot) of the subtitle files read next to the videos. */
export const EXTERNAL_SUBTITLE_EXTENSIONS = Object.keys(SUBTITLE_CODECS);

const CONTENT_TYPES: Record<string, string> = {
  '.srt': 'application/x-subrip; charset=utf-8',
  '.ass': 'text/x-ssa; charset=utf-8',
  '.ssa': 'text/x-ssa; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
};

export const getExternalSubtitleContentType = (filePath: string): string =>
  CONTENT_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';

const FORCED_FLAGS = new Set(['forced', 'forzado', 'forzados', 'forces', 'force']);
const SDH_FLAGS = new Set(['sdh', 'cc', 'hi']);
const IGNORED_FLAGS = new Set(['default', 'external', 'ext']);
/** Regions that mean the Latin American Spanish (es-MX, es-419...), the rest is the one of Spain. */
const SPAIN_REGIONS = new Set(['es', 'esp']);

const comparable = (text: string): string => text.normalize('NFC').toLowerCase();

export const isExternalSubtitleFile = (fileName: string): boolean =>
  Object.hasOwn(SUBTITLE_CODECS, path.extname(fileName).toLowerCase());

/** The language, the forced flag and the words for the title in the dot separated parts of a name. */
function readNameParts(parts: string[]): {
  languageTag: string;
  forced: boolean;
  titleParts: string[];
} {
  let languageTag = '';
  let forced = false;
  const titleParts: string[] = [];

  for (const part of parts) {
    const lower = part.toLowerCase();
    const partLanguage = languageTag ? undefined : languageTagFromName(part);

    if (FORCED_FLAGS.has(lower)) {
      forced = true;
    } else if (SDH_FLAGS.has(lower)) {
      titleParts.push('SDH');
    } else if (partLanguage) {
      languageTag = partLanguage;
      // "es-MX" or "es-419": only the title tells the variants of Spanish apart
      const region = lower.split(/[-_]/)[1];
      if (languageTag === 'spa' && region && !SPAIN_REGIONS.has(region)) titleParts.push('Latino');
    } else if (!IGNORED_FLAGS.has(lower)) {
      titleParts.push(part);
    }
  }

  return { languageTag, forced, titleParts };
}

function englishLanguageName(languageTag: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(languageTag) ?? '';
  } catch {
    return '';
  }
}

/**
 * Reads the language, the forced flag and the rest of the name of a subtitle file named after its
 * video, following the convention of Plex: "<video name>.<language>[.forced|.sdh|.<title>].<ext>".
 */
export function parseExternalSubtitleName(
  videoBaseName: string,
  fileName: string,
): Omit<SubtitleTrack, 'id' | 'selected'> | null {
  const ext = path.extname(fileName).toLowerCase();
  const format = SUBTITLE_CODECS[ext];
  if (!format) return null;

  const base = comparable(videoBaseName);
  const name = fileName.slice(0, -ext.length);
  const comparableName = comparable(name);
  if (comparableName !== base && !comparableName.startsWith(`${base}.`)) return null;

  // Normalized as when compared: "ñ" may be written with one character or two
  const parts = name
    .normalize('NFC')
    .slice(base.length)
    .split('.')
    .map((part) => part.trim())
    .filter(Boolean);

  const { languageTag, forced, titleParts } = readNameParts(parts);
  const language = languageTag ? englishLanguageName(languageTag) : '';

  return {
    codec: format.codec,
    codecExt: format.longName,
    displayTitle: `${forced ? '(Forced)' : ''}(${format.name})`,
    language,
    languageTag,
    title: titleParts.join(' '),
    forced,
    externalFile: fileName,
  };
}

/**
 * Subtitle files next to the video and named after it (like Plex). Their ids continue from
 * {@link EXTERNAL_SUBTITLE_ID_BASE} in the order of their names, so they never clash with the
 * streams of the file.
 */
export async function findExternalSubtitles(videoPath: string): Promise<SubtitleTrack[]> {
  if (!videoPath) return [];

  const folder = path.dirname(videoPath);
  const videoBaseName = path.basename(videoPath, path.extname(videoPath));

  let entries: string[];
  try {
    entries = (await fs.readdir(folder, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && isExternalSubtitleFile(entry.name))
      .map((entry) => entry.name);
  } catch (err) {
    logger.warn({ err, folder }, 'Could not look for subtitle files next to the video');
    return [];
  }

  return entries
    .sort((a, b) => a.localeCompare(b))
    .map((fileName) => parseExternalSubtitleName(videoBaseName, fileName))
    .filter((track) => track !== null)
    .map((track, index) => ({ ...track, id: EXTERNAL_SUBTITLE_ID_BASE + index, selected: false }));
}

/** Full path of a subtitle file of the video, only when it is one of the ones found next to it. */
export async function resolveExternalSubtitlePath(
  videoPath: string,
  fileName: string,
): Promise<string | null> {
  const tracks = await findExternalSubtitles(videoPath);
  const track = tracks.find((candidate) => candidate.externalFile === fileName);
  return track?.externalFile ? path.join(path.dirname(videoPath), track.externalFile) : null;
}
