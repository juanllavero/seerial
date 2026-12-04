import { getSignedSongStreamUrl, useGetMediaBackground, useGetSeries } from '@seerial/api';
import type { Movie, Season, Series } from '@seerial/domain';
import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsTablet } from '@/shared/hooks/use-tablet';
import { Button } from '@/shared/ui/button';
import FlexBox from '@/shared/ui/flex-box';
import { Skeleton } from '@/shared/ui/skeleton';
import DownloadMediaDialog, {
  type DownloadTarget,
  type ThemeMediaKind,
} from './download-media/download-media-dialog';

interface MediaTabProps {
  series?: Series;
  season?: Season;
  movie?: Movie;
}

/** What the server has for a content (null: nothing) */
interface ThemeMediaFile {
  fileName: string;
  /** A season playing the one of its series */
  inherited: boolean;
}

/** Plays the theme song of a content, streamed through a signed URL like the songs */
function ThemeSongPlayer({ contentId, fileName }: { contentId: string; fileName: string }) {
  const [src, setSrc] = useState('');

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new file (another download) needs a new URL
  useEffect(() => {
    let cancelled = false;
    getSignedSongStreamUrl({ filePath: 'none', localId: contentId, isWeb: true, expiresIn: '30m' })
      .then((url) => {
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setSrc('');
      });

    return () => {
      cancelled = true;
    };
  }, [contentId, fileName]);

  if (!src) return <Skeleton className="h-12 w-full" />;

  return (
    // biome-ignore lint/a11y/useMediaCaption: a theme song has no captions
    <audio controls className="w-full" src={src} />
  );
}

interface ThemeMediaSectionProps {
  kind: ThemeMediaKind;
  target: DownloadTarget;
  onDownload: () => void;
}

function ThemeMediaSection({ kind, target, onDownload }: ThemeMediaSectionProps) {
  const { t } = useTranslation();
  const isTablet = useIsTablet();

  // Refreshed when a download of this client ends (web-socket store)
  const { data, isLoading, error } = useGetMediaBackground<ThemeMediaFile | null>(
    target.owner,
    kind,
    {
      enabled: Boolean(target.id),
      params: { id: target.id },
      retry: false,
    },
  );

  const renderContent = () => {
    if (isLoading) {
      return (
        <Skeleton
          className={kind === 'video' ? `w-full ${isTablet ? 'h-16' : 'h-20'}` : 'h-12 w-full'}
        />
      );
    }

    if (error || !data) {
      return (
        <div className="bg-muted flex min-h-12 w-full items-center justify-center rounded-lg px-4 py-3">
          <p className="text-muted-foreground text-center text-sm">
            {error
              ? t('themeMediaLoadError')
              : t(kind === 'video' ? 'noVideoFound' : 'noMusicFound')}
          </p>
        </div>
      );
    }

    return (
      <div className="w-full space-y-2">
        {/* The web client does not play background videos: only the file is listed */}
        <p className="text-muted-foreground truncate text-sm">{data.fileName}</p>
        {data.inherited && (
          <p className="text-muted-foreground text-xs">{t('themeMediaFromSeries')}</p>
        )}
        {kind === 'music' && <ThemeSongPlayer contentId={target.id} fileName={data.fileName} />}
      </div>
    );
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{t(kind)}</h3>
        {/* Usable while it is still checking: searching does not depend on it */}
        <Button
          variant="outline"
          size="sm"
          onClick={onDownload}
          className="flex items-center gap-2"
        >
          <Download className="h-4 w-4" />
          {t('downloadButton')}
        </Button>
      </div>
      {renderContent()}
    </div>
  );
}

function MediaTab({ series, season, movie }: MediaTabProps) {
  const isTablet = useIsTablet();
  const [searching, setSearching] = useState<ThemeMediaKind | null>(null);

  const target: DownloadTarget = series
    ? { owner: 'series', id: series.id }
    : season
      ? { owner: 'season', id: season.id }
      : { owner: 'movie', id: movie?.id ?? '' };

  // A season is searched with the name of its series
  const { data: parentSeries } = useGetSeries<Series>(season?.seriesId ?? '', {
    enabled: Boolean(season?.seriesId),
  });
  const searchName = series
    ? series.name
    : season
      ? `${parentSeries?.name ?? ''} ${season.name ?? ''}`.trim()
      : (movie?.name ?? '');

  return (
    <FlexBox
      direction="column"
      gap={6}
      justify="start"
      align="center"
      height={isTablet ? '25rem' : '35rem'}
      hideScrollbar={isTablet}
      scroll="vertical"
      className="p-4"
    >
      <ThemeMediaSection kind="video" target={target} onDownload={() => setSearching('video')} />
      <ThemeMediaSection kind="music" target={target} onDownload={() => setSearching('music')} />

      {/* Opens over this dialog, which stays open to show the result */}
      <DownloadMediaDialog
        type={searching}
        target={target}
        searchName={searchName}
        close={() => setSearching(null)}
      />
    </FlexBox>
  );
}

export default MediaTab;
