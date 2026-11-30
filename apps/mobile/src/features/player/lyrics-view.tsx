import { useCatalogLyrics, useGetSongLyrics } from '@seerial/api';
import {
  buildLyricGroups,
  type LyricGroup,
  type LyricSegment,
  type LyricsLine,
  type MusicTrack,
} from '@seerial/domain';
import { type ComponentRef, memo, useEffect, useMemo, useRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { isCatalogTrack } from '@/shared/catalog/catalog-tracks';
import { offlineDb } from '@/shared/offline/offline-db';
import { player } from '@/shared/player/player-controller';
import { useSettingsStore } from '@/shared/settings/settings-store';
import { useLyricsClock } from './use-lyrics-clock';

const DIMMED = 0.32;
/** Pause the automatic scroll for a while after the user scrolls by hand */
const MANUAL_SCROLL_PAUSE_MS = 3500;

interface WordProps {
  segment: LyricSegment;
  position: SharedValue<number>;
  isActiveLine: boolean;
  small?: boolean;
}

/** A word of a synced (TTML / enhanced LRC) line: it lights up while it is sung */
function Word({ segment, position, isActiveLine, small }: WordProps) {
  const style = useAnimatedStyle(() => {
    if (!isActiveLine) return { opacity: 1 };
    const end = segment.endTime ?? segment.startTime + 0.3;
    const now = position.value;
    if (now <= segment.startTime) return { opacity: DIMMED };
    if (now >= end) return { opacity: 1 };
    return {
      opacity: DIMMED + (1 - DIMMED) * ((now - segment.startTime) / (end - segment.startTime)),
    };
  });

  return (
    <Animated.Text style={[small ? styles.backgroundText : styles.lineText, style]}>
      {segment.text}
    </Animated.Text>
  );
}

interface LineProps {
  group: LyricGroup;
  state: 'past' | 'active' | 'next';
  position: SharedValue<number>;
  onPress: () => void;
}

const Line = memo(function Line({ group, state, position, onPress }: LineProps) {
  const isActive = state === 'active';
  const alignRight = group.agent === 'v2';

  return (
    <Pressable
      onPress={onPress}
      style={[styles.group, alignRight && styles.groupRight, { opacity: isActive ? 1 : DIMMED }]}
    >
      {group.lines.map((line, index) =>
        line.isEnhanced && line.segments.length > 0 ? (
          <View
            key={`${index}-${line.text}`}
            style={[styles.words, alignRight && styles.wordsRight]}
          >
            {line.segments.map((segment, segmentIndex) => (
              <Word
                key={`${segment.startTime}-${segmentIndex}`}
                segment={segment}
                position={position}
                isActiveLine={isActive}
              />
            ))}
          </View>
        ) : (
          <Text
            key={`${index}-${line.text}`}
            style={[styles.lineText, alignRight && styles.textRight]}
          >
            {line.text}
          </Text>
        ),
      )}

      {!!group.backgroundVocals?.length && (
        <View style={[styles.words, alignRight && styles.wordsRight]}>
          {group.backgroundVocals.map((segment, index) => (
            <Word
              key={`bg-${segment.startTime}-${index}`}
              segment={segment}
              position={position}
              isActiveLine={isActive}
              small
            />
          ))}
        </View>
      )}

      {!!group.translationText && (
        <Text style={[styles.translation, alignRight && styles.textRight]}>
          {group.translationText}
          {group.translationBackgroundVocals ? ` ${group.translationBackgroundVocals}` : ''}
        </Text>
      )}
    </Pressable>
  );
});

/**
 * Lyrics of the playing track: the library ones (with the copy saved on the device for
 * downloaded songs, so they work offline), or LRCLIB for catalog tracks.
 */
function useTrackLyrics(track: MusicTrack): {
  lyrics: LyricsLine[] | undefined;
  isLoading: boolean;
} {
  const catalog = isCatalogTrack(track);
  const offline = useMemo(
    () => (catalog ? null : offlineDb.getLyrics(track.id)),
    [catalog, track.id],
  );
  const library = useGetSongLyrics<LyricsLine[]>(track.id, {
    enabled: !catalog && !offline,
    initialData: offline ?? undefined,
  });
  const external = useCatalogLyrics(track.catalogId ?? '', {
    enabled: catalog && !!track.catalogId,
  });
  const query = catalog ? external : library;
  return { lyrics: query.data ?? offline ?? undefined, isLoading: query.isLoading && !offline };
}

export function LyricsView({ track }: { track: MusicTrack }) {
  const showTranslation = useSettingsStore((state) => state.showLyricsTranslation);
  const showPronunciation = useSettingsStore((state) => state.showLyricsPronunciation);
  const { lyrics, isLoading } = useTrackLyrics(track);

  const groups = useMemo(
    () => (lyrics ? buildLyricGroups(lyrics, { showTranslation, showPronunciation }) : []),
    [lyrics, showTranslation, showPronunciation],
  );
  const isSynced = groups.some((group) => group.time > 0);
  const { position, activeIndex } = useLyricsClock(groups, isSynced);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<number[]>([]);
  const viewportHeight = useRef(0);
  const manualUntil = useRef(0);

  useEffect(() => {
    if (activeIndex < 0 || Date.now() < manualUntil.current) return;
    const y = offsets.current[activeIndex];
    if (y === undefined) return;
    scrollRef.current?.scrollTo({
      y: Math.max(y - viewportHeight.current * 0.28, 0),
      animated: true,
    });
  }, [activeIndex]);

  if (isLoading) return <ActivityIndicator color="white" style={styles.loading} />;
  if (groups.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No hay letra para esta canción</Text>
      </View>
    );
  }

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      onLayout={(event) => {
        viewportHeight.current = event.nativeEvent.layout.height;
      }}
      onScrollBeginDrag={() => {
        manualUntil.current = Date.now() + MANUAL_SCROLL_PAUSE_MS;
      }}
    >
      {groups.map((group, index) => (
        <View
          key={`${group.time}-${index}`}
          onLayout={(event) => {
            offsets.current[index] = event.nativeEvent.layout.y;
          }}
        >
          <Line
            group={group}
            state={
              !isSynced || index === activeIndex ? 'active' : index < activeIndex ? 'past' : 'next'
            }
            position={position}
            onPress={() => {
              if (!isSynced) return;
              manualUntil.current = 0;
              void player.seek(group.time * 1000);
            }}
          />
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: 24,
    paddingBottom: 240,
    gap: 22,
  },
  loading: {
    flex: 1,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 17,
    color: 'rgba(255,255,255,0.6)',
  },
  group: {
    gap: 4,
    paddingRight: 24,
  },
  groupRight: {
    paddingRight: 0,
    paddingLeft: 24,
    alignItems: 'flex-end',
  },
  words: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  wordsRight: {
    justifyContent: 'flex-end',
  },
  lineText: {
    fontSize: 30,
    lineHeight: 37,
    fontWeight: '800',
    color: 'white',
  },
  textRight: {
    textAlign: 'right',
  },
  backgroundText: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
    color: 'white',
  },
  translation: {
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.75)',
  },
});
