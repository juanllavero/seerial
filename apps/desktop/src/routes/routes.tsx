import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import DownloadsPage from '@/features/downloads/components/downloads-page';
import LocalScope from '@/features/downloads/components/local-scope';
import { LyricsEditorPage } from '@/features/lyrics-editor';
import { SubtitleEditorPage } from '@/features/subtitle-editor';
import {
  AlbumDetails,
  AlbumsPage,
  CollectionDetails,
  Home,
  Library,
  LoginPage,
  MovieDetails,
  PlaylistDetails,
  PlaylistsPage,
  SearchPage,
  SeriesDetails,
  VideoPlayer,
  VideoPlayerFile,
} from '@/pages';
import { BaseLayout, TopBarLayout } from '@/shared/layouts';
import Root from './root';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Root />}>
        <Route path="/login" element={<LoginPage />} />
        <Route index element={<Navigate to="/home" replace />} />

        {/* Layout with top bar (excluding details pages) and with a slide animation page transition */}
        <Route element={<TopBarLayout />}>
          <Route path="/home" element={<Home />} />
          <Route path="library/:libraryId/:type" element={<Library />} />
          <Route path="details/movie/:movieId" element={<MovieDetails />} />
          <Route path="details/series/:seriesId" element={<SeriesDetails />} />
          <Route path="details/album/:albumId" element={<AlbumDetails />} />
          <Route path="details/collection/:collectionId/:type" element={<CollectionDetails />} />
          <Route path="details/playlist/:playlistId" element={<PlaylistDetails />} />
          <Route path="/albums" element={<AlbumsPage />} />
          <Route path="/playlists" element={<PlaylistsPage />} />
          <Route path="/search" element={<SearchPage />} />

          {/* The same screens, filled only with what is downloaded */}
          <Route
            path="downloads"
            element={
              <LocalScope>
                <Outlet />
              </LocalScope>
            }
          >
            <Route index element={<DownloadsPage />} />
            <Route path="details/movie/:movieId" element={<MovieDetails />} />
            <Route path="details/series/:seriesId" element={<SeriesDetails />} />
            <Route path="details/album/:albumId" element={<AlbumDetails />} />
            <Route path="details/playlist/:playlistId" element={<PlaylistDetails />} />
          </Route>
        </Route>

        {/* Layout with no top bar and with a fade animation page transition */}
        <Route element={<BaseLayout />}>
          <Route path="video-player/file" element={<VideoPlayerFile />} />
          <Route path="video-player/:videoId" element={<VideoPlayer />} />
          <Route path="lyrics-editor/:songId" element={<LyricsEditorPage />} />
          <Route path="subtitle-editor" element={<SubtitleEditorPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
