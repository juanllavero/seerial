import { useGetSongLyrics } from '@seerial/api';
import type { LRCFile, LRCLine } from '@seerial/domain';
import { useMusicStore } from '@seerial/stores';
import i18next from 'i18next';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { shallow } from 'zustand/shallow';
import { useIsMobile } from '@/shared/hooks/use-mobile';
import { getLanguageName } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import Loading from '@/shared/ui/loading';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';

const LRCVisualizer = () => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const { currentSong, currentTime, isShown, seekTo } = useMusicStore(
    (state) => ({
      currentSong: state.currentSong,
      currentTime: state.currentTime,
      isShown: state.isShown,
      seekTo: state.seekTo,
    }),
    shallow,
  );
  const [selectedLRCFile, setSelectedLRCFile] = useState<LRCFile | null>(null);
  const [lines, setLines] = useState<LRCLine[]>([]);
  const [currentLineIndex, setCurrentLineIndex] = useState(0);
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data: lyrics, isLoading } = useGetSongLyrics<LRCFile[]>(currentSong?.id ?? '', {
    enabled: Boolean(currentSong?.id && isShown),
  });

  useEffect(() => {
    if (lyrics && lyrics.length > 0) setSelectedLRCFile(lyrics[0]);
  }, [lyrics]);

  useEffect(() => {
    const parseLrc = (content: string): LRCLine[] => {
      const lines = content.split(/\r\n?|\n/);
      const lrcLines: LRCLine[] = [];
      lines.forEach((line) => {
        const trimmedLine = line.trim();
        if (!trimmedLine) return;
        const metadataMatch = trimmedLine.match(/^\[([a-zA-Z]+):(.*)\]$/);
        if (metadataMatch) {
          return;
        }
        const timeMatch = trimmedLine.match(/\[(\d{1,2}):(\d{2})\.(\d{2,3})\](.*)/);
        if (timeMatch) {
          const minutes = parseInt(timeMatch[1], 10);
          const seconds = parseInt(timeMatch[2], 10);
          const milliseconds = parseInt(timeMatch[3].padEnd(3, '0'), 10);
          const time = minutes * 60 + seconds + milliseconds / 1000;
          const text = timeMatch[4].trim();
          lrcLines.push({ time, text: text || '♪' });
        }
      });
      return lrcLines.sort((a, b) => a.time - b.time);
    };

    if (selectedLRCFile) {
      setLines(parseLrc(selectedLRCFile.content));
    }
  }, [selectedLRCFile]);

  useEffect(() => {
    let newCurrentIndex = 0;
    for (let i = lines.length - 1; i >= 0; i--) {
      if (currentTime >= lines[i].time) {
        newCurrentIndex = i;
        break;
      }
    }
    setCurrentLineIndex(newCurrentIndex);
  }, [currentTime, lines]);

  useEffect(() => {
    if (!isUserScrolling && containerRef.current && lines.length > 0) {
      const container = containerRef.current;
      const currentLineElement = container.children[0]?.children[currentLineIndex] as HTMLElement;

      if (!currentLineElement) return;

      const lineHeight = currentLineElement.offsetHeight;
      const containerHeight = container.clientHeight;

      const targetScrollTop = currentLineElement.offsetTop - containerHeight / 2 + lineHeight / 2;

      container.scrollTo({
        top: Math.max(0, targetScrollTop),
        behavior: 'smooth',
      });
    }
  }, [currentLineIndex, isUserScrolling, lines]);

  const handleScroll = () => {
    setIsUserScrolling(true);
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = setTimeout(() => {
      setIsUserScrolling(false);
    }, 2000);
  };

  const handleLineClick = (time: number) => seekTo(time);
  const getLineOpacity = (index: number) => {
    if (isUserScrolling) {
      if (index === currentLineIndex) return 'opacity-100';
      return 'opacity-50';
    }

    if (index === currentLineIndex) return 'opacity-100';
    if (index < currentLineIndex) return 'opacity-0';
    return 'opacity-50';
  };
  const getLineScale = (index: number) => (index === currentLineIndex ? 'scale-105' : 'scale-100');
  const getLineBlur = (index: number) => {
    if (isUserScrolling) return ''; // No blur on scroll
    return index === currentLineIndex ? '' : 'blur-[2px]';
  };
  const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

  if (isLoading) return <Loading />;

  return (
    <div className="p-x-[0.5rem] @container flex h-full w-full flex-col gap-1 rounded-lg">
      <div
        ref={containerRef}
        className="no-scrollbar w-full grow overflow-x-hidden overflow-y-auto"
        onScroll={handleScroll}
      >
        <div className="space-y-10 px-6 py-8">
          {!isMobile && (
            <div className="absolute z-200 mt-20 flex flex-col gap-2 rounded-xl bg-black/50 p-5">
              {lyrics && lyrics.length > 1 && (
                <>
                  <span className="text-xl font-black">{t('languageText')}</span>
                  <Select
                    value={selectedLRCFile?.language}
                    onValueChange={(value) => {
                      setSelectedLRCFile(lyrics.find((l) => l.language === value) ?? null);
                    }}
                  >
                    <SelectTrigger className="w-fit min-w-40">
                      <SelectValue placeholder={t('languageText')} />
                    </SelectTrigger>
                    <SelectContent>
                      {lyrics?.map((lrcFile) => (
                        <SelectItem key={lrcFile.language} value={lrcFile.language}>
                          {capitalize(getLanguageName(lrcFile.language, i18next.language) ?? '')}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              )}
              <Button variant={'secondary'}>
                <div className="flex gap-1">
                  <Plus />
                  {t('addLyrics')}
                </div>
              </Button>
            </div>
          )}
          {lyrics && lyrics.length > 0 ? (
            lines.map((line, index) => {
              const isCurrentLine = index === currentLineIndex;
              const lineClasses = isCurrentLine ? 'text-white' : 'text-gray-400';
              return (
                <div key={`${line.time}-${line.text}`} className="rounded-lg px-4 py-2 text-center">
                  <button
                    type="button"
                    onClick={() => handleLineClick(line.time)}
                    className={`cursor-pointer font-black transition-all duration-300 ease-out ${getLineOpacity(index)} ${getLineScale(index)} ${getLineBlur(
                      index,
                    )} text-2xl @lg:text-4xl @2xl:text-5xl ${lineClasses} hover:text-white hover:opacity-100`}
                    aria-label={`Seek to lyric at ${line.time.toFixed(2)} seconds`}
                  >
                    {line.text}
                  </button>
                </div>
              );
            })
          ) : (
            <div className="flex h-full min-h-75 w-full items-center justify-center">
              <span className="text-center text-2xl font-bold">{t('lyricsNotFound')}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LRCVisualizer;
