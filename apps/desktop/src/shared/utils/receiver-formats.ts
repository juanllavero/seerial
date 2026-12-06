/** Surround formats a receiver can decode, with the names mpv uses for passthrough. */
export const RECEIVER_FORMATS = ['ac3', 'eac3', 'dts', 'dts-hd', 'truehd'] as const;

export type ReceiverFormat = (typeof RECEIVER_FORMATS)[number];

export const RECEIVER_FORMAT_NAMES: Record<ReceiverFormat, string> = {
  ac3: 'Dolby Digital (AC-3)',
  eac3: 'Dolby Digital Plus (E-AC-3)',
  dts: 'DTS',
  'dts-hd': 'DTS-HD',
  truehd: 'Dolby TrueHD',
};

/**
 * ffmpeg codecs the receiver cannot decode. DTS-HD alone is not one: its DTS core is sent to a
 * receiver that only knows DTS.
 */
export function unsupportedReceiverCodecs(formats: ReceiverFormat[]): string[] {
  const codecs: string[] = (['ac3', 'eac3', 'truehd'] as const).filter(
    (format) => !formats.includes(format),
  );
  if (!formats.includes('dts') && !formats.includes('dts-hd')) codecs.push('dts');
  return codecs;
}
