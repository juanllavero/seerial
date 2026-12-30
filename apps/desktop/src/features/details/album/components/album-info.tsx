import type { Album, DetailsData } from '@seerial/domain';
import { useTranslation } from 'react-i18next';
import DownloadBadge from '@/features/downloads/components/download-badge';
import { songKey } from '@/features/downloads/types';
import Tertiary from '@/shared/components/text/tertiary';
import Title from '@/shared/components/text/title';

interface AlbumInfoProps {
  album: Album | undefined;
  details: DetailsData | undefined;
  isPlaylist: boolean;
}

/** The year of the tags may be a whole date: "1 ene 2022" in the interface language. */
function formatReleaseDate(value: string, language: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** What goes under the cover: artist, title, date and genres (a playlist: how many songs). */
function AlbumInfo({ album, details, isPlaylist }: AlbumInfoProps) {
  const { t, i18n } = useTranslation();
  const year = details?.year || album?.year;
  const artists = album?.albumArtists
    ?.map(({ artist }) => artist?.name)
    .filter(Boolean)
    .join(', ');
  const kicker = isPlaylist ? 'PLAYLIST' : artists;
  const subtitle = isPlaylist
    ? album && t('songCount', { count: album.songs?.length ?? 0 })
    : [year && formatReleaseDate(year, i18n.language), details?.genres].filter(Boolean).join(' · ');
  const downloadKeys = album?.songs?.flatMap((song) => (song.id ? [songKey(song.id)] : []));

  return (
    <div className="flex w-full flex-col gap-[0.6dvh]">
      {!!kicker && <Tertiary className="text-stone-400!">{kicker}</Tertiary>}
      <Title className="line-clamp-2 text-[5.4vh]! leading-tight">
        {details?.title || album?.title || ''}
      </Title>
      <div className="flex items-center gap-[1.5dvh]">
        {!!subtitle && <Tertiary className="text-stone-400!">{subtitle}</Tertiary>}
        {!!downloadKeys?.length && <DownloadBadge keys={downloadKeys} />}
      </div>
    </div>
  );
}

export default AlbumInfo;
