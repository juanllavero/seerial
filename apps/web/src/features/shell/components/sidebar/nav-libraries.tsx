import { API, apiClient, useCreate, useGetLibraries } from '@seerial/api';
import type { Library } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useDataStore, useServerStore, useWebSocketStore } from '@seerial/stores';
import { useQueryClient } from '@tanstack/react-query';
import { t } from 'i18next';
import {
  Film,
  FolderOpen,
  MoreVertical,
  Music,
  Pencil,
  Plus,
  SearchIcon,
  Trash2,
  TvMinimal,
} from 'lucide-react';
import type React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { shallow } from 'zustand/shallow';
import { type DialogName, type DialogPayloads, useDialogStore } from '@/features/management';
import { LibraryTypes } from '@/shared/data/enums/library-types';
import { SortableProvider } from '@/shared/lists/sortable-grid';
import { SortableItem } from '@/shared/lists/sortable-item';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from '@/shared/ui/sidebar';
import SmallSpinner from './loading/small-spinner';

interface Item {
  id: string;
  name: string;
  type: string;
  logo: React.ElementType;
  action: () => void;
}

interface NavLibraryItemProps {
  item: Item;
  index: number;
  activeItem: Item | null;
  analyzingLibraryId: string | null;
  analyzing: boolean;
  isAdmin: boolean;
  isMobile: boolean;
  libraries: Library[];
  openDialog: <T extends DialogName>(name: T, payload: DialogPayloads[T]) => void;
  searchFiles: (id: string) => void;
}

function NavLibraryItem({
  item,
  index,
  activeItem,
  analyzingLibraryId,
  analyzing,
  isAdmin,
  isMobile,
  libraries,
  openDialog,
  searchFiles,
}: NavLibraryItemProps) {
  const isActive = activeItem?.id === item.id;
  const content = (
    <>
      <SidebarMenuButton asChild tooltip={item.name}>
        <Link
          to={`/library/${item.id}/${item.type}`}
          className={`flex items-center gap-2 ${isActive ? 'bg-transparent' : ''}`}
          onClick={(e) => {
            e.preventDefault();
            item.action();
          }}
          style={{ color: isActive ? 'var(--app-color)' : '' }}
        >
          {analyzingLibraryId === item.id && analyzing ? <SmallSpinner /> : <item.logo />}
          <span className="font-semibold" style={{ color: isActive ? 'var(--app-color)' : '' }}>
            {item.name}
          </span>
        </Link>
      </SidebarMenuButton>
      {isAdmin && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuAction showOnHover>
              <MoreVertical />
              <span className="sr-only">More</span>
            </SidebarMenuAction>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-48 rounded-lg"
            side={isMobile ? 'bottom' : 'right'}
            align={isMobile ? 'end' : 'start'}
          >
            <DropdownMenuItem
              onClick={() => {
                const library = libraries.find((l) => l.id === item.id);
                if (library) openDialog('library', { id: library.id });
              }}
            >
              <Pencil className="text-muted-foreground" />
              <span>{t('editButton')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => searchFiles(item.id)}>
              <SearchIcon className="text-muted-foreground" />
              <span>{t('searchFiles')}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => openDialog('deleteLibrary', { id: item.id })}>
              <Trash2 className="text-muted-foreground" />
              <span>{t('removeLibrary')}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  );

  return (
    <SidebarMenuItem>
      {/* Only admins decide the order, which is the same for everybody */}
      {isAdmin ? (
        <SortableItem id={item.id} index={index} ignoreTouch>
          {content}
        </SortableItem>
      ) : (
        content
      )}
    </SidebarMenuItem>
  );
}

const NavLibraries = () => {
  const { isMobile } = useSidebar();
  const connectWS = useWebSocketStore((state) => state.connectWS);
  const setAnalyzing = useWebSocketStore((state) => state.setAnalyzing);
  const { analyzing, analyzingLibraryId } = useWebSocketStore(
    (state) => ({
      analyzing: state.analyzing,
      analyzingLibraryId: state.analyzingLibraryId,
    }),
    shallow,
  );
  const navigate = useNavigate();

  const isAdmin = useIsAdmin();
  const { apiKeyStatus } = useServerStore(
    (state) => ({
      apiKeyStatus: state.apiKeyStatus,
    }),
    shallow,
  );
  const { openDialog } = useDialogStore(
    (state) => ({
      openDialog: state.openDialog,
    }),
    shallow,
  );
  const { selectedLibraryId, selectLibrary } = useDataStore(
    (state) => ({
      selectedLibraryId: state.selectedLibraryId,
      selectLibrary: state.selectLibrary,
    }),
    shallow,
  );
  const { create: createRequest } = useCreate<void>();

  const queryClient = useQueryClient();
  const { data, isLoading, mutate } = useGetLibraries<Library[]>({
    refetchOnWindowFocus: false,
    staleTime: Number.POSITIVE_INFINITY,
  });

  const libraries = data ? data : [];

  const librariesItems = libraries.map((library) => ({
    id: library.id,
    name: library.name,
    type: library.type,
    logo:
      library.type === LibraryTypes.SHOWS
        ? TvMinimal
        : library.type === LibraryTypes.MOVIES
          ? Film
          : Music,
    action: () => {
      selectLibrary(library.id);
      navigate(`/library/${library.id}/${library.type}`);
    },
  }));

  const reorderLibraries = async (sourceIndex: number, destinationIndex: number) => {
    const reordered = [...libraries];
    const [moved] = reordered.splice(sourceIndex, 1);
    if (!moved) return;
    reordered.splice(destinationIndex, 0, moved);
    // Shown right away; the refetch brings back the previous order if the server rejects it
    queryClient.setQueriesData({ queryKey: ['libraries', 'getAll'] }, reordered);

    try {
      await apiClient.patch(API.libraries.reorder, {
        orderedLibraryIds: reordered.map((library) => library.id),
      });
    } catch (error) {
      console.error('Libraries could not be reordered', error);
    } finally {
      await mutate();
    }
  };

  const searchFiles = async (libraryId: string) => {
    if (analyzing) return;

    await connectWS();
    setAnalyzing(true, libraryId);

    const started = await createRequest(API.libraries.scan(libraryId), undefined);
    if (!started) {
      setAnalyzing(false, '');
    }
  };

  const activeItem = librariesItems.find((item) => item.id === selectedLibraryId) || null;

  return (
    <>
      {isLoading || !libraries || libraries.length === 0 ? null : (
        <>
          {/* Separator */}
          <SidebarSeparator />

          {/* Libraries */}
          <SidebarGroup>
            <SidebarGroupLabel>{t('libraries')}</SidebarGroupLabel>
            <SidebarMenu>
              <SortableProvider
                items={librariesItems}
                onDragEnd={reorderLibraries}
                renderItem={(item) => (
                  <div className="flex items-center gap-2 rounded-lg bg-sidebar-accent p-2 text-sm font-semibold">
                    <item.logo className="size-4" />
                    {item.name}
                  </div>
                )}
              >
                {librariesItems.map((item, index) => (
                  <NavLibraryItem
                    key={item.id}
                    index={index}
                    item={item}
                    activeItem={activeItem}
                    analyzingLibraryId={analyzingLibraryId}
                    analyzing={analyzing}
                    isAdmin={isAdmin}
                    isMobile={isMobile}
                    libraries={libraries}
                    openDialog={openDialog}
                    searchFiles={searchFiles}
                  />
                ))}
              </SortableProvider>
            </SidebarMenu>
          </SidebarGroup>
        </>
      )}

      {isAdmin && apiKeyStatus && (
        <>
          {/* Separator */}
          <SidebarSeparator />
          {/* Add Library */}
          <SidebarGroup>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip={t('libraryWindowTitle')}
                  onClick={() => {
                    if (!analyzing) {
                      openDialog('library', {});
                    }
                  }}
                >
                  <button
                    type="button"
                    className="flex items-center gap-2"
                    style={{
                      color: analyzing ? '#999999' : '',
                      cursor: analyzing ? 'not-allowed' : '',
                    }}
                    onClick={(e) => e.preventDefault()}
                  >
                    <Plus />
                    <span style={{ color: analyzing ? '#999999' : '' }}>
                      {t('libraryWindowTitle')}
                    </span>
                  </button>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
          {/* Manage Collections */}
          <SidebarGroup>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip={t('manageCollections')}
                  onClick={() => openDialog('manageCollections', {})}
                >
                  <button
                    type="button"
                    className="flex items-center gap-2"
                    onClick={(e) => e.preventDefault()}
                  >
                    <FolderOpen />
                    <span>{t('manageCollections')}</span>
                  </button>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>{' '}
        </>
      )}
    </>
  );
};

export default NavLibraries;
