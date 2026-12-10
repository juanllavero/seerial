import { createWithEqualityFn } from 'zustand/traditional';
import { refreshChangedImages } from './images-changed';

export type DialogPayloads = {
  // Libraries
  library: { id?: string }; // undefined = add, string = edit

  // Edit dialogs — id obligatorio
  /** `type`: the library type it is opened from, as music collections have their own poster */
  collection: { id: string; type?: string };
  movie: { id: string };
  series: { id: string };
  season: { id: string };
  episode: { id: string };
  album: { id: string };
  song: { id: string };
  video: { id: string };

  // Management dialogs — no payload
  manageCollections: Record<string, never>;

  // Delete dialogs — id obligatorio
  deleteLibrary: { id: string };
  deleteSeries: { id: string };
  deleteMovie: { id: string };
  deleteSeason: { id: string };
  deleteEpisode: { id: string };
  deleteAlbum: { id: string };
  deleteSong: { id: string };
  deleteVideo: { id: string };
  deletePlaylist: { id: string };
  deleteCollection: { id: string };

  // Feature dialogs
  identification: { seriesId?: string; movieId?: string };
  episodesGroup: { seriesId: string };
  mediaInfo: { movieId: string };
};

export type DialogName = keyof DialogPayloads;

interface DialogState {
  open: DialogName | null;
  payload: DialogPayloads[DialogName] | null;
  openDialog: <T extends DialogName>(name: T, payload: DialogPayloads[T]) => void;
  closeDialog: () => void;
}

export const useDialogStore = createWithEqualityFn<DialogState>((set) => ({
  open: null,
  payload: null,
  openDialog: (name, payload) => set({ open: name, payload }),
  closeDialog: () => {
    set({ open: null, payload: null });
    refreshChangedImages();
  },
}));
