import { type EditCue, resolveCueEnd } from '@seerial/domain';

const WINDOW_S = 24;

/**
 * The subtitles in time: a strip that scrolls with the video, the playhead in the middle. Each
 * block is a line, from when it appears to when it goes away; the gaps are the moments with no
 * subtitle.
 */
export default function Timeline({
  cues,
  position,
  selected,
  live,
}: {
  cues: EditCue[];
  position: number;
  selected: number;
  /** A line that is on screen right now and has no end yet: it grows with the video */
  live?: number;
}) {
  const from = position - WINDOW_S / 2;
  const toPercent = (time: number) => ((time - from) / WINDOW_S) * 100;

  return (
    <div className="relative mx-[5dvh] mt-[0.9dvh] h-[3.6dvh] overflow-hidden rounded-[0.8dvh] bg-white/8">
      {cues.map((cue, index) => {
        if (cue.start === null) return null;
        const end = index === live ? position : (resolveCueEnd(cues, index) ?? cue.start);
        if (end < from || cue.start > from + WINDOW_S) return null;
        const left = Math.max(0, toPercent(cue.start));
        const right = Math.min(100, toPercent(Math.max(end, cue.start + 0.15)));
        return (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: the position is what identifies a line
            key={index}
            className={`absolute top-[0.5dvh] bottom-[0.5dvh] overflow-hidden rounded-[0.5dvh] px-[0.6dvh] text-[1.2dvh] leading-[2.6dvh] whitespace-nowrap ${
              index === live
                ? 'bg-emerald-400/70 text-black'
                : index === selected
                  ? 'bg-(--app-color) text-white'
                  : 'bg-white/30 text-white'
            }`}
            style={{ left: `${left}%`, width: `${Math.max(0.4, right - left)}%` }}
          >
            {cue.text.replace(/\n/g, ' ')}
          </div>
        );
      })}
      <div className="absolute inset-y-0 left-1/2 w-[0.3dvh] -translate-x-1/2 bg-white" />
    </div>
  );
}
