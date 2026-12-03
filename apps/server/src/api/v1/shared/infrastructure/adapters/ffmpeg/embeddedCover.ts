import { executeFfmpeg, executeFfprobe } from './nativeFfmpeg';

/**
 * Saves the picture embedded in an audio file (ID3, MP4 or Vorbis cover art) as a JPEG.
 * Returns false when the file has none; throws when it can't be read or written.
 */
export async function extractEmbeddedCover(
  audioPath: string,
  destination: string,
): Promise<boolean> {
  // ffmpeg exposes the cover art of audio files as a video stream
  const data = (await executeFfprobe(audioPath)) as { streams?: Array<{ codec_type?: string }> };
  if (!data.streams?.some((stream) => stream.codec_type === 'video')) return false;

  await executeFfmpeg(
    [
      '-v',
      'error',
      '-y',
      '-i',
      audioPath,
      '-map',
      '0:v:0',
      '-frames:v',
      '1',
      '-q:v',
      '2',
      '-update',
      '1',
      destination,
    ],
    { lowPriority: true },
  );
  return true;
}
