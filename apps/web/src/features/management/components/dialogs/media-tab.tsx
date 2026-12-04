import {
  getSignedSongStreamUrl,
  getSignedVideoStreamUrlPassthrough,
  useGetMediaBackground,
  useGetSeries,
} from '@seerial/api';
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

interface ThemeMediaPlayerProps {
  kind: ThemeMediaKind;
  contentId: string;
  fileName: string;
}

/** Signed URL of the theme song or background video of a content */
const signedThemeMediaUrl = (kind: ThemeMediaKind, localId: string) =>
  kind === 'music'
    ? getSignedSongStreamUrl({ filePath: 'none', localId, isWeb: true, expiresIn: '30m' })
    : // The server may have to convert the video first: this can take a while the first time
      getSignedVideoStreamUrlPassthrough({ filePath: 'none', localId, expiresIn: '30m' });

/** Plays the theme song or background video of a content, streamed through a signed URL */
function ThemeMediaPlayer({ kind, contentId, fileName }: ThemeMediaPlayerProps) {
  const [src, setSrc] = useState('');

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new file (another download) needs a new URL
  useEffect(() => {
    let cancelled = false;
    setSrc('');
    signedThemeMediaUrl(kind, contentId)
      .then((url) => {
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setSrc('');
      });

    return () => {
      cancelled = true;
    };
  }, [kind, contentId, fileName]);

  if (kind === 'video') {
    if (!src) return <Skeleton className="aspect-video w-full rounded-lg" />;
    return (
      // biome-ignore lint/a11y/useMediaCaption: a background video has no captions
      <video controls playsInline className="aspect-video w-full rounded-lg bg-black" src={src} />
    );
  }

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
        <ThemeMediaPlayer kind={kind} contentId={target.id} fileName={data.fileName} />
        <p className="text-muted-foreground truncate text-sm">{data.fileName}</p>
        {data.inherited && (
          <p className="text-muted-foreground text-xs">{t('themeMediaFromSeries')}</p>
        )}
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
