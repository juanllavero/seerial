import { isLosslessCodec, type MusicStreamRequest, type Song } from '@seerial/domain';
import type { MobileAudioServicePort, PreparedAudio } from '../ports/MobileAudioServicePort';

export interface PreparedMobileStream extends PreparedAudio {
  variant: 'original' | 'atmos';
  isAtmos: boolean;
  isLossless: boolean;
}

type SongFinder = (songId: string) => Promise<Song | null>;

/**
 * Picks the file of a song a mobile client should play (the original or its Dolby Atmos
 * version) and makes it playable for the client profile.
 */
export class PrepareMobileStreamUseCase {
  constructor(
    private findSong: SongFinder,
    private mobileAudio: MobileAudioServicePort,
  ) {}

  async execute(songId: string, request: MusicStreamRequest): Promise<PreparedMobileStream | null> {
    const song = await this.findSong(songId);
    if (!song) return null;

    const variant = request.variant ?? 'auto';
    const wantsAtmos = variant === 'atmos' || (variant === 'auto' && request.preferAtmos !== false);

    // The `.atmos` companion only exists when the original is not Atmos itself
    const atmosFile = song.atmosFileSrc || (song.hasDolbyAtmos ? song.fileSrc : null);
    const useAtmos = wantsAtmos && !!atmosFile;
    const filePath = useAtmos && atmosFile ? atmosFile : song.fileSrc;

    const prepared = await this.mobileAudio.prepare(filePath, request.profile ?? 'ios');

    return {
      ...prepared,
      variant: useAtmos ? 'atmos' : 'original',
      // Atmos survives only when the E-AC-3 stream reaches the device untouched
      isAtmos: useAtmos && prepared.codec === 'eac3' && prepared.mode !== 'transcode',
      isLossless: isLosslessCodec(prepared.codec),
    };
  }
}
