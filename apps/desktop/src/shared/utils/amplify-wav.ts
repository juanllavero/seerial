/**
 * A copy of a 16-bit PCM WAV file with its samples multiplied by `gain`. An audio element cannot
 * play above the volume of its file.
 */
export function amplifyWav(wav: ArrayBuffer, gain: number): Blob {
  const view = new DataView(wav.slice(0));
  const chunkId = (offset: number) =>
    String.fromCharCode(...[0, 1, 2, 3].map((index) => view.getUint8(offset + index)));

  // After the RIFF header come the chunks: id, size and content (padded to an even size)
  for (let offset = 12; offset + 8 <= view.byteLength; ) {
    const size = view.getUint32(offset + 4, true);
    if (chunkId(offset) === 'data') {
      const end = Math.min(offset + 8 + size, view.byteLength - 1);
      for (let sample = offset + 8; sample < end; sample += 2) {
        const value = Math.round(view.getInt16(sample, true) * gain);
        view.setInt16(sample, Math.max(-32768, Math.min(32767, value)), true);
      }
      break;
    }
    offset += 8 + size + (size % 2);
  }

  return new Blob([view.buffer], { type: 'audio/wav' });
}
