import { useSearchMedia } from '@seerial/api';
import type { MediaSearchResult } from '@seerial/domain';
import { useWebSocketStore } from '@seerial/stores';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { shallow } from 'zustand/shallow';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { ModalWrapper } from '@/shared/ui/modal-wrapper';
import DownloadMediaCard from './download-media-card';
import DownloadMediaCardSkeleton from './download-media-card-skeleton';
import type { DownloadTarget, ThemeMediaKind } from './download-media-dialog';

/** yt-dlp takes a few seconds per search: the same one is not repeated while the dialog is used */
const SEARCH_CACHE_MS = 5 * 60_000;

function defaultSearchText(type: ThemeMediaKind, searchName: string): string {
  if (searchName === '') return '';
  return `${searchName} ${type === 'music' ? 'ost' : 'trailer'}`;
}

function getVideoId(url: string) {
  return url.match(/(?:v=|\/embed\/|\.be\/|\/shorts\/)([\w-]{11})/)?.[1];
}

interface DownloadMediaSearchProps {
  type: ThemeMediaKind;
  target: DownloadTarget;
  searchName: string;
  /** The file is saved on the server */
  onDownloaded: () => void;
}

function DownloadMediaSearch({ type, target, searchName, onDownloaded }: DownloadMediaSearchProps) {
  const { t } = useTranslation();
  const { downloadAudio, downloadVideo, downloaded, setDownloaded } = useWebSocketStore(
    (state) => ({
      downloadAudio: state.downloadAudio,
      downloadVideo: state.downloadVideo,
      downloaded: state.downloaded,
      setDownloaded: state.setDownloaded,
    }),
    shallow,
  );

  const [playerResult, setPlayerResult] = useState<MediaSearchResult | null>(null);
  const [searchText, setSearchText] = useState(() => defaultSearchText(type, searchName));
  const [submittedSearchText, setSubmittedSearchText] = useState(searchText);
  const edited = useRef(false);
  /** A download started from this dialog: only its end closes it */
  const startedHere = useRef(false);

  // The name of the series of a season arrives later: the search starts with it unless the user
  // already wrote another one
  useEffect(() => {
    if (edited.current) return;
    const text = defaultSearchText(type, searchName);
    setSearchText(text);
    setSubmittedSearchText(text);
  }, [type, searchName]);

  const {
    data: searchResults,
    isFetching: searching,
    error: searchError,
    refetch: searchAgain,
  } = useSearchMedia<MediaSearchResult[]>({
    enabled: submittedSearchText.trim() !== '',
    params: { query: submittedSearchText.trim() },
    queryKey: ['search', 'media', submittedSearchText.trim()],
    staleTime: SEARCH_CACHE_MS,
    retry: false,
  });

  useEffect(() => {
    if (downloaded && startedHere.current) {
      startedHere.current = false;
      setDownloaded(false);
      onDownloaded();
    }
  }, [downloaded, onDownloaded, setDownloaded]);

  const downloadMedia = (media: MediaSearchResult) => {
    startedHere.current = true;
    if (type === 'music') void downloadAudio(media.id, media.url, target);
    else void downloadVideo(media.id, media.url, target);
  };

  const search = () => {
    // The same text searches again (the previous search may have failed)
    if (searchText.trim() === submittedSearchText.trim()) void searchAgain();
    else setSubmittedSearchText(searchText);
  };

  const renderResults = () => {
    if (searching) {
      return ['skeleton-1', 'skeleton-2', 'skeleton-3', 'skeleton-4'].map((key) => (
        <DownloadMediaCardSkeleton key={key} />
      ));
    }

    if (searchError || !searchResults || searchResults.length === 0) {
      return <span className="text-muted-foreground text-sm">{t('noResults')}</span>;
    }

    return searchResults.map((result) => (
      <DownloadMediaCard
        key={result.id}
        result={result}
        playMedia={setPlayerResult}
        downloadMedia={downloadMedia}
      />
    ));
  };

  const videoId = playerResult ? getVideoId(playerResult.url) : undefined;

  return (
    <div className="flex h-full w-full flex-col gap-4 p-4">
      <form
        className="flex w-full items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <Input
          type="text"
          value={searchText}
          className="flex-1"
          onChange={(event) => {
            edited.current = true;
            setSearchText(event.target.value);
          }}
        />
        <Button type="submit" disabled={searchText.trim() === ''}>
          {t('searchButton')}
        </Button>
      </form>

      <div className="flex w-full flex-col gap-3">{renderResults()}</div>

      <ModalWrapper
        title={playerResult?.title ?? ''}
        tabs={[
          {
            title: '',
            content: videoId && (
              <div className="w-full p-4">
                <iframe
                  className="aspect-video w-full rounded-lg"
                  src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`}
                  title={playerResult?.title ?? 'YouTube'}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ),
          },
        ]}
        isOpen={playerResult !== null}
        close={() => setPlayerResult(null)}
        hideButtons
      />
    </div>
  );
}

export default DownloadMediaSearch;
