import path from 'node:path';
import type { SubtitleTrack } from '@seerial/domain';
import { UserVideoPreferenceModel } from '@/api/v1/users/infrastructure/persistence/models/UserVideoPreferenceModel';
import { VideoModel } from '@/api/v1/videos/infrastructure/persistence/models/VideoModel';
import logger from '@/utils/logger';
import { externalSubtitlesOf, listSubtitleFiles } from '../adapters/ffmpeg/externalSubtitles';
import { TrackSelectionService } from './TrackSelectionService';
import { type TrackedVideo, UserVideoPreferencesService } from './UserVideoPreferencesService';

type SyncableVideo = Pick<TrackedVideo, 'id' | 'fileSrc' | 'subtitleTracks'>;

/** What changes in a video when its subtitle files change. */
export interface ExternalSubtitlesUpdate {
  subtitleTracks: SubtitleTrack[];
  selectedAudioTrack?: number;
  selectedSubtitleTrack?: number;
}

/** Listings of the folders read while answering one request: episodes usually share them. */
type FolderListings = Map<string, Promise<string[] | null>>;

export const externalSubtitlesKey = (tracks: SubtitleTrack[] | undefined | null): string =>
  JSON.stringify((tracks ?? []).filter((track) => track.externalFile));

/**
 * Keeps the subtitle files next to the videos (see `externalSubtitles`) in the stored subtitle
 * tracks, which is where every client chooses the track from. They are added after the analysis of
 * the video, so they are looked for again whenever the video is sent to a client.
 *
 * A subtitle file is shown by default (the default selection prefers them), so when the files of
 * a video change its default tracks are chosen again and the subtitles users picked before are
 * forgotten: they could not know about the new file, and their index may point to another track.
 */
export class ExternalSubtitlesService {
  private constructor() {}

  /**
   * Brings up to date the videos found anywhere inside `payload` (a video, a movie with its
   * videos, a series with its episodes...). Call it before overlaying the picks of the user.
   */
  static async refresh<T>(payload: T): Promise<T> {
    const folders: FolderListings = new Map();

    for (const copies of UserVideoPreferencesService.findVideos(payload).values()) {
      const video = copies.find(
        (copy) => typeof copy.fileSrc === 'string' && Array.isArray(copy.subtitleTracks),
      );
      if (!video) continue;

      try {
        const update = await ExternalSubtitlesService.sync(video, folders);
        if (update) for (const copy of copies) Object.assign(copy, update);
      } catch (err) {
        logger.warn({ err, videoId: video.id }, 'Could not update the subtitle files of the video');
      }
    }
    return payload;
  }

  /**
   * Stores the subtitle files found now next to the video when they are not the stored ones.
   * @returns The new subtitle fields of the video, or null when nothing changed.
   */
  static async sync(
    video: SyncableVideo,
    folders: FolderListings = new Map(),
  ): Promise<ExternalSubtitlesUpdate | null> {
    if (!video.fileSrc || !Array.isArray(video.subtitleTracks)) return null;

    const folder = path.dirname(video.fileSrc);
    let listing = folders.get(folder);
    if (!listing) {
      listing = listSubtitleFiles(folder);
      folders.set(folder, listing);
    }
    const fileNames = await listing;
    // An unreachable folder says nothing about its files: keep what is stored
    if (!fileNames) return null;

    const external = externalSubtitlesOf(video.fileSrc, fileNames);
    if (externalSubtitlesKey(video.subtitleTracks) === externalSubtitlesKey(external)) return null;

    const subtitleTracks = [
      ...video.subtitleTracks.filter((track) => !track.externalFile),
      ...external,
    ];
    await VideoModel.update(video.id, { subtitleTracks });
    logger.info(
      { videoId: video.id, files: external.length },
      'Subtitle files of the video changed',
    );

    return ExternalSubtitlesService.afterChange(video.id, subtitleTracks);
  }

  /** Chooses the default tracks again and forgets the subtitles users picked for the video. */
  static async afterChange(
    videoId: string,
    subtitleTracks: SubtitleTrack[],
  ): Promise<ExternalSubtitlesUpdate> {
    await UserVideoPreferenceModel.update({ videoId }, { selectedSubtitleTrack: null });
    await TrackSelectionService.applyToVideo(videoId);

    const stored = await VideoModel.findOne({
      where: { id: videoId },
      select: { id: true, selectedAudioTrack: true, selectedSubtitleTrack: true },
    });
    return {
      subtitleTracks,
      selectedAudioTrack: stored?.selectedAudioTrack ?? undefined,
      selectedSubtitleTrack: stored?.selectedSubtitleTrack ?? undefined,
    };
  }
}
