import path from 'node:path';
import type { AudioInfo, SongFileTags } from '@seerial/domain';
import type { FileSystemServicePort } from '@/api/v1/shared/application/ports/FileSystemServicePort';
import { getAudioInfo } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/audioInfo';
import { measureIntegratedLoudness } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/loudness';
import logger from '@/utils/logger';
import { getSongVariant } from '@/utils/songVariants';
import { isMatroskaAudio, yearFromTagDate } from '@/utils/tagYear';
import type { Song } from '../../domain/Song';
import { mergeFileTags } from './fileTags';
import { type ReadVolumeNormalization, readVolumeNormalization } from './volumeNormalization';
import type { SongsRepositoryPort } from '../ports/SongsRepositoryPort';

const syncLogger = logger.child({ category: 'Song File Sync' });

/** Files that accompany a song: `name.atmos.ext`. */
export interface SongCompanions {
  /** All `name.atmos.ext` candidates, as they still have to be verified to be Dolby Atmos. */
  atmos: string[];
}

/** The fields of a song that come from the tags of its file */
export function songFileTags(info: AudioInfo, musicFile: string): SongFileTags {
  return {
    title: info.title || path.parse(musicFile).name,
    artists: info.artists || [],
    composers: info.composers || [],
    trackNumber: info.trackNumber || 0,
    discNumber: info.discNumber || 1,
  };
}

type ReadAudioInfo = (filePath: string) => Promise<AudioInfo | undefined>;
type MeasureLoudness = (filePath: string) => Promise<number | null>;

/** Atmos is mastered quieter than the stereo original; never attenuate more than this. */
const MIN_MATCH_GAIN_DB = -15;

/**
 * Keeps the file-derived data of a song up to date: Dolby Atmos flag and Atmos version.
 * Companion files are never created as songs.
 */
export class SongFileSyncService {
  constructor(
    private readonly fileSystemService: FileSystemServicePort,
    private readonly songsRepo: SongsRepositoryPort,
    private readonly readAudioInfo: ReadAudioInfo = getAudioInfo,
    private readonly measureLoudness: MeasureLoudness = measureIntegratedLoudness,
    private readonly readNormalization: ReadVolumeNormalization = readVolumeNormalization,
  ) {}

  /**
   * Loudness of a plain song (neither Atmos nor with an Atmos version) and the gain that brings it
   * to the server's target, so the whole collection plays at a similar volume. Atmos is
   * bitstreamed and cannot be adjusted, and a song with an Atmos version is already matched to it.
   * The measurement (ebur128 decodes the whole file) is only made when the song has none yet.
   */
  private async computeNormalization(
    musicFile: string,
    eligible: boolean,
    known: { lufs: number | null; remeasure: boolean },
  ): Promise<{ loudnessLufs: number | null; volumeGainDb: number | null }> {
    if (!eligible) return { loudnessLufs: null, volumeGainDb: null };

    const { enabled, targetLufs } = await this.readNormalization();
    let lufs = known.lufs;
    if (enabled && (known.remeasure || lufs === null)) lufs = await this.measureLoudness(musicFile);

    const gain =
      enabled && lufs !== null
        ? Math.round(Math.min(0, targetLufs - lufs) * 10) / 10 || 0
        : null;
    return { loudnessLufs: lufs, volumeGainDb: gain };
  }

  /**
   * Gain (dB, never positive so it cannot clip) that makes the original as loud as its Atmos
   * version. Atmos is bitstreamed to the receiver, so only the original can be adjusted.
   */
  private async computeMatchGain(original: string, atmos: string): Promise<number | null> {
    const [originalLufs, atmosLufs] = await Promise.all([
      this.measureLoudness(original),
      this.measureLoudness(atmos),
    ]);
    if (originalLufs === null || atmosLufs === null) return null;

    const gain = Math.min(0, Math.max(MIN_MATCH_GAIN_DB, atmosLufs - originalLufs));
    return Math.round(gain * 10) / 10 || 0;
  }

  /**
   * Finds the companion files of the given songs by listing their folders.
   * Companions are matched by file name (case-insensitive) in the same folder.
   */
  async findCompanions(musicFiles: string[]): Promise<Map<string, SongCompanions>> {
    const companionsByFolder = new Map<string, Map<string, SongCompanions>>();

    for (const folder of new Set(musicFiles.map((file) => path.dirname(file)))) {
      companionsByFolder.set(folder, await this.listFolderCompanions(folder));
    }

    const result = new Map<string, SongCompanions>();
    for (const musicFile of musicFiles) {
      const key = path.parse(musicFile).name.toLowerCase();
      const companions = companionsByFolder.get(path.dirname(musicFile))?.get(key);
      if (companions) result.set(musicFile, companions);
    }

    return result;
  }

  /**
   * Creates the song when it does not exist (using `buildNewSong` for its base data),
   * or refreshes its file-derived data when it changed. Returns null if it can't be read.
   */
  async sync(
    musicFile: string,
    companions: SongCompanions | undefined,
    buildNewSong: (info: AudioInfo) => Partial<Song>,
    /** `force` reads the tags again even if the file looks the same */
    { force = false }: { force?: boolean } = {},
  ): Promise<Song | null> {
    const existing = await this.songsRepo.findByPath(musicFile);
    const stats = await this.fileSystemService.getFileStats(musicFile);
    const modifiedAt = stats ? Math.floor(stats.mtimeMs) : null;
    const size = stats?.size ?? null;

    if (!existing) {
      return this.createSong(musicFile, companions, modifiedAt, size, buildNewSong);
    }

    if (!existing.id) return existing;

    const patch = await this.buildRefreshPatch(
      existing,
      musicFile,
      companions,
      modifiedAt,
      size,
      force,
    );
    if (Object.keys(patch).length === 0) return existing;

    syncLogger.debug({ musicFile, patch }, 'Refreshing song file data');
    return { ...existing, ...(await this.songsRepo.update(existing.id, patch)) };
  }

  private async createSong(
    musicFile: string,
    companions: SongCompanions | undefined,
    modifiedAt: number | null,
    size: number | null,
    buildNewSong: (info: AudioInfo) => Partial<Song>,
  ): Promise<Song | null> {
    const info = await this.readAudioInfo(musicFile);
    if (!info) return null;

    const atmosFileSrc = info.hasDolbyAtmos ? null : await this.findAtmosVersion(companions);

    const normalization = await this.computeNormalization(
      musicFile,
      !info.hasDolbyAtmos && !atmosFileSrc,
      { lufs: null, remeasure: true },
    );

    return this.songsRepo.create({
      ...buildNewSong(info),
      fileSrc: musicFile,
      year: yearFromTagDate(info.date),
      audioQuality: info.audioQuality,
      hasDolbyAtmos: info.hasDolbyAtmos || !!atmosFileSrc,
      atmosFileSrc,
      atmosMatchGainDb: atmosFileSrc ? await this.computeMatchGain(musicFile, atmosFileSrc) : null,
      ...normalization,
      fileModifiedAt: modifiedAt,
      fileSize: size,
      fileTags: songFileTags(info, musicFile),
    });
  }

  private async buildRefreshPatch(
    song: Song,
    musicFile: string,
    companions: SongCompanions | undefined,
    modifiedAt: number | null,
    size: number | null,
    force: boolean,
  ): Promise<Partial<Song>> {
    const patch: Partial<Song> = {};
    let unreadable = false;

    // Songs analyzed before the file time was tracked are always re-analyzed once
    const wasAnalyzed = song.fileModifiedAt !== null && song.fileModifiedAt !== undefined;
    const fileChanged = modifiedAt !== null && song.fileModifiedAt !== modifiedAt;
    let originalIsAtmos = song.hasDolbyAtmos === true && !song.atmosFileSrc;
    const originalChanged = fileChanged || !wasAnalyzed;
    // Songs scanned before the year was stored: read once those without album, whose year is
    // shown from the file (the songs of an album show the album's)
    const yearMissing =
      ((song.year ?? null) === null && !song.albumId) || (!song.year && isMatroskaAudio(musicFile));

    // Songs scanned before their quality was stored are read once
    const qualityMissing = !song.audioQuality;

    // Songs scanned before their tags were remembered are read once
    if (fileChanged || !wasAnalyzed || yearMissing || qualityMissing || !song.fileTags || force) {
      const info = await this.readAudioInfo(musicFile);
      unreadable = !info;

      if (info) {
        this.addTagChanges(patch, song, songFileTags(info, musicFile), {
          fileChanged: fileChanged && wasAnalyzed,
          force,
        });
        originalIsAtmos = info.hasDolbyAtmos;
        if (info.audioQuality !== song.audioQuality) patch.audioQuality = info.audioQuality;
        if (info.codec !== song.codec) patch.codec = info.codec;
        if (info.duration && info.duration * 60 !== song.duration) {
          patch.duration = info.duration * 60;
        }
        const year = yearFromTagDate(info.date);
        if (year !== (song.year ?? null)) patch.year = year;
      }
    }

    // A file that can't be read (still being copied) is analyzed again in the next scan
    if ((fileChanged || !wasAnalyzed) && !unreadable) {
      if (modifiedAt !== null) patch.fileModifiedAt = modifiedAt;
      // A changed file may have a picture now: look for it again
      if (fileChanged && song.coverSrc === '') patch.coverSrc = null;
    }

    if (size !== null && !unreadable && size !== (song.fileSize ?? null)) patch.fileSize = size;

    const atmosFileSrc = originalIsAtmos
      ? null
      : await this.findAtmosVersion(companions, song.atmosFileSrc);
    const hasDolbyAtmos = originalIsAtmos || !!atmosFileSrc;

    if (song.hasDolbyAtmos !== hasDolbyAtmos) patch.hasDolbyAtmos = hasDolbyAtmos;
    if ((song.atmosFileSrc ?? null) !== atmosFileSrc) patch.atmosFileSrc = atmosFileSrc;

    // Loudness is only measured when needed: ebur128 decodes both files completely
    const currentGain = song.atmosMatchGainDb ?? null;
    if (!atmosFileSrc) {
      if (currentGain !== null) patch.atmosMatchGainDb = null;
    } else if (
      originalChanged ||
      currentGain === null ||
      (song.atmosFileSrc ?? null) !== atmosFileSrc
    ) {
      const gain = await this.computeMatchGain(musicFile, atmosFileSrc);
      if (gain !== currentGain) patch.atmosMatchGainDb = gain;
    }

    const normalization = await this.computeNormalization(
      musicFile,
      !originalIsAtmos && !atmosFileSrc,
      { lufs: song.loudnessLufs ?? null, remeasure: originalChanged },
    );
    if (normalization.loudnessLufs !== (song.loudnessLufs ?? null)) {
      patch.loudnessLufs = normalization.loudnessLufs;
    }
    if (normalization.volumeGainDb !== (song.volumeGainDb ?? null)) {
      patch.volumeGainDb = normalization.volumeGainDb;
    }

    return patch;
  }

  private addTagChanges(
    patch: Partial<Song>,
    song: Song,
    tags: SongFileTags,
    options: { fileChanged: boolean; force: boolean },
  ): void {
    // A title replaced by its international name is compared by the one of the file
    const current = { ...song, title: song.originalTitle || song.title };
    const merge = mergeFileTags<SongFileTags>(current, song.fileTags, tags, options);

    Object.assign(patch, merge.patch);
    if (merge.patch.title !== undefined && song.originalTitle) patch.originalTitle = null;
    if (merge.remember) patch.fileTags = merge.remember;
  }

  /**
   * Returns the first `.atmos` companion that really is Dolby Atmos.
   * The currently registered one is trusted while it still exists, to avoid re-probing it on every scan.
   */
  private async findAtmosVersion(
    companions: SongCompanions | undefined,
    current?: string | null,
  ): Promise<string | null> {
    const candidates = companions?.atmos ?? [];

    if (current && candidates.includes(current)) return current;

    for (const candidate of candidates) {
      const info = await this.readAudioInfo(candidate);
      if (info?.hasDolbyAtmos) return candidate;

      syncLogger.info({ candidate }, 'Ignoring .atmos file that is not Dolby Atmos');
    }

    return null;
  }

  private async listFolderCompanions(folder: string): Promise<Map<string, SongCompanions>> {
    const companionsByName = new Map<string, SongCompanions>();
    const entries = await this.fileSystemService.getFilesInFolder(folder);

    const names = entries
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));

    for (const name of names) {
      const filePath = path.join(folder, name);
      const variant = getSongVariant(filePath);
      if (variant?.kind !== 'atmos' || !this.fileSystemService.isAudioFile(filePath)) continue;

      const key = variant.baseName.toLowerCase();
      const companions = companionsByName.get(key) ?? { atmos: [] };

      companions.atmos.push(filePath);

      companionsByName.set(key, companions);
    }

    return companionsByName;
  }
}
