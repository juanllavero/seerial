import type { MusicMetadataPort } from '@/api/v1/albums/application/ports/MusicMetadataPort';
import {
  better,
  hasAsianScript,
  isSuspectTitle,
} from '@/api/v1/albums/application/services/internationalNames';
import { getAudioInfo } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/audioInfo';
import logger from '@/utils/logger';
import { yearFromTagDate } from '@/utils/tagYear';
import type { SongsRepositoryPort } from '../ports/SongsRepositoryPort';

const looseLogger = logger.child({ category: 'Music names' });

/**
 * The songs of the playlists have no album of the library, but their files still say which one
 * they come from: the songs of each one are looked up together, as the songs of an album are.
 */
export class LocalizeLooseSongsUseCase {
  constructor(
    private songsRepo: SongsRepositoryPort,
    private provider: MusicMetadataPort,
  ) {}

  /** Returns true when a song changed. What is not found or fails is tried again in the next scan. */
  async execute(songIds: string[]): Promise<boolean> {
    const groups = await this.groupByAlbumTag(songIds);
    let changed = false;

    for (const group of groups.values()) {
      try {
        changed = (await this.localize(group)) || changed;
      } catch (error) {
        looseLogger.warn({ error, album: group.album }, 'Failed to look up the names of songs');
      }
    }
    return changed;
  }

  /** The songs with names in Asian scripts, by the album and the artist their files say */
  private async groupByAlbumTag(songIds: string[]) {
    const groups = new Map<string, LooseGroup>();

    for (const id of songIds) {
      const song = await this.songsRepo.findById(id);
      const artists = song?.artists ?? [];
      // A title in latin letters naming a version may be a mistake of an earlier matching
      const suspect = !!song && isSuspectTitle(song.title);
      if (!song?.id || !(suspect || hasAsianScript(song.title) || artists.some(hasAsianScript))) {
        continue;
      }

      const info = await getAudioInfo(song.fileSrc);
      if (suspect) {
        // The title of the file proves it: it goes back to it to be matched again
        if (!hasAsianScript(info?.title)) continue;
        song.title = info?.title ?? song.title;
        await this.songsRepo.update(song.id, { title: song.title });
      }
      // Without the album, the position of a song says nothing about which release it is in
      if (!info?.album) continue;

      const key = `${info.album}\u0000${info.artist}`;
      const group = groups.get(key) ?? { album: info.album, year: '', songs: [] };
      group.year ||= yearFromTagDate(info.date);
      group.songs.push({
        id: song.id,
        title: song.title,
        artists,
        discNumber: song.discNumber,
        trackNumber: song.trackNumber,
        duration: song.duration,
      });
      groups.set(key, group);
    }
    return groups;
  }

  private async localize(group: LooseGroup): Promise<boolean> {
    const names = await this.provider.findInternationalNames({
      artists: [...new Set(group.songs.flatMap((song) => song.artists))],
      year: group.year,
      tracks: group.songs,
    });
    if (!names) return false;

    let changed = false;
    for (const song of group.songs) {
      const title = names.tracks.find((track) => track.id === song.id)?.title ?? '';
      const artists = song.artists.map((name) =>
        name === names.artist.localName && better(name, names.artist.name)
          ? names.artist.name
          : name,
      );
      const changes = {
        ...(better(song.title, title) ? { title, originalTitle: song.title } : {}),
        ...(artists.some((name, index) => name !== song.artists[index]) ? { artists } : {}),
      };
      if (Object.keys(changes).length === 0) continue;

      await this.songsRepo.update(song.id, changes);
      changed = true;
    }

    looseLogger.info(
      { album: group.album, songs: group.songs.length, changed },
      'Names of songs looked up',
    );
    return changed;
  }
}

interface LooseGroup {
  album: string;
  year: string;
  songs: {
    id: string;
    title: string;
    artists: string[];
    discNumber: number;
    trackNumber: number;
    duration: number;
  }[];
}
