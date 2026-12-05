import { useDataStore, useGradientStore, useServerStore } from '@seerial/stores';
import type React from 'react';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { shallow } from 'zustand/shallow';
import { DialogManager } from '@/features/management';
import {
  DesktopMusicPlayer,
  DesktopMusicPlayerExpanded,
  MobileMusicPlayer,
  MusicPlayer,
} from '@/features/player';
import { useIsMobile } from '@/shared/hooks/use-mobile';
import '../../styles/utils.css';
import GradientBackground from './backgrounds/gradient-background';
import './base-layout.css';
import BackgroundMedia from './backgrounds/background-media';
import DetailsBackgroundLayers from './backgrounds/details-background-layers';

export default function BaseLayout({ children }: { children: React.ReactNode }) {
  const { user } = useServerStore(
    (state) => ({
      user: state.currentUser,
    }),
    shallow,
  );
  const { currentBackground } = useDataStore(
    (state) => ({
      currentBackground: state.currentBackground,
    }),
    shallow,
  );
  const selectedBackgroundForGradient = useGradientStore((state) => state.selectedBackground);
  const generateGradient = useGradientStore((state) => state.generateGradient);
  const isMobile = useIsMobile();

  const location = useLocation();
  const inDetailsPage =
    location.pathname.includes('/movie/') ||
    location.pathname.includes('/series/') ||
    location.pathname.includes('/album/') ||
    location.pathname.includes('/collection/');
  const inMusicPage = location.pathname.includes('/album/');

  useEffect(() => {
    if (selectedBackgroundForGradient) {
      generateGradient(selectedBackgroundForGradient, false);
    }
  }, [generateGradient, selectedBackgroundForGradient]);

  return (
    <div className="relative">
      <GradientBackground imageSrc={selectedBackgroundForGradient} showGradient={inMusicPage} />

      {/* Albums have their own gradient: the image of the last movie or series must not cover it */}
      {inDetailsPage && (
        <DetailsBackgroundLayers imageSrc={currentBackground} isHidden={inMusicPage} />
      )}

      {/* After the image, so the theme video is painted over it */}
      {user && <BackgroundMedia />}

      {/* Toaster root */}
      <Toaster theme="dark" richColors />

      {/* Load components only if the user is logged in */}
      {user && (
        <>
          <DialogManager />
          <MusicPlayer />

          {isMobile ? (
            <MobileMusicPlayer />
          ) : (
            <>
              <DesktopMusicPlayer />
              <DesktopMusicPlayerExpanded />
            </>
          )}
        </>
      )}

      {children}
    </div>
  );
}
