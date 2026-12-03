import type { MusicArtistRef, MusicTrack } from '@seerial/domain';
import { useMemo } from 'react';
import { useDownloadsStore } from './downloads-store';
import type { OfflineCollection } from './offline-db';

export interface OfflineAlbum {
  id: string;
  title: string;
  artists: MusicArtistRef[];
  coverSrc: string | null;
  tracks: MusicTrack[];
}

export interface OfflineArtist {
  id: string;
  name: string;
  imageSrc: string | null;
  tracks: MusicTrack[];
}

export interface OfflinePlaylist extends OfflineCollection {
  tracks: MusicTrack[];
}

const byTrackOrder = (a: MusicTrack, b: MusicTrack) =>
  (a.discNumber || 0) - (b.discNumber || 0) || (a.trackNumber || 0) - (b.trackNumber || 0);
const byText = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });

/**
 * The "Downloaded" library: built only from what is on the device (no server requests).
 * Albums and artists come from the downloaded songs; playlists are the downloaded ones.
 */
export function useOfflineLibrary() {
  const entries = useDownloadsStore((state) => state.tracks);
  const collections = useDownloadsStore((state) => state.collections);

  return useMemo(() => {
    const tracks = Object.values(entries)
      .filter((entry) => entry.state === 'done')
      .map((entry) => entry.track);
    const byId = new Map(tracks.map((track) => [track.id, track] as const));

    const albums = new Map<string, OfflineAlbum>();
    const artists = new Map<string, OfflineArtist>();
    for (const track of tracks) {
      if (track.albumId) {
        const album = albums.get(track.albumId) ?? {
          id: track.albumId,
          title: track.albumTitle ?? '',
          artists: track.albumArtists,
          coverSrc: track.coverSrc,
          tracks: [],
        };
        album.tracks.push(track);
        albums.set(track.albumId, album);
      }

      const credited =
        track.albumArtists.length > 0
          ? track.albumArtists
          : track.artists.map((name) => ({ id: name, name }));
      for (const artistRef of credited) {
        const artist = artists.get(artistRef.id) ?? {
          id: artistRef.id,
          name: artistRef.name,
          imageSrc: track.coverSrc,
          tracks: [],
        };
        artist.tracks.push(track);
        artists.set(artistRef.id, artist);
      }
    }

    const playlists: OfflinePlaylist[] = Object.values(collections)
      .filter((collection) => collection.type === 'playlist')
      .map((collection) => ({
        ...collection,
        tracks: collection.trackIds
          .map((id) => byId.get(id))
          .filter((track): track is MusicTrack => !!track),
      }))
      .sort((a, b) => byText(a.title, b.title));

    for (const album of albums.values()) album.tracks.sort(byTrackOrder);

    return {
      tracks: [...tracks].sort((a, b) => byText(a.title, b.title)),
      albums: [...albums.values()].sort((a, b) => byText(a.title, b.title)),
      artists: [...artists.values()].sort((a, b) => byText(a.name, b.name)),
      playlists,
      pending: Object.values(entries).filter(
        (entry) => entry.state === 'queued' || entry.state === 'downloading',
      ).length,
      failed: Object.values(entries).filter((entry) => entry.state === 'failed').length,
      bytes: Object.values(entries).reduce((total, entry) => total + (entry.size || 0), 0),
    };
  }, [entries, collections]);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(0)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}
