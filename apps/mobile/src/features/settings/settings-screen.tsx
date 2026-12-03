import { musicLibraryApi, musicLibraryKeys, useMusicDownloadJobs } from '@seerial/api';
import type { MusicDownloadState } from '@seerial/domain';
import { useQueryClient } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { downloads, pumpDownloads } from '@/shared/offline/download-manager';
import { formatBytes, useOfflineLibrary } from '@/shared/offline/use-offline-library';
import { player } from '@/shared/player/player-controller';
import { usePlayerStore } from '@/shared/player/player-store';
import { useSessionStore } from '@/shared/session/session-store';
import { type AtmosMode, useSettingsStore } from '@/shared/settings/settings-store';
import { colors } from '@/shared/theme/colors';
import { SeerialPlayer } from '../../../modules/seerial-player';

const ATMOS_OPTIONS: { value: AtmosMode; label: string; detail: string }[] = [
  {
    value: 'automatic',
    label: 'Automático',
    detail:
      'Reproduce la versión Dolby Atmos cuando exista. iOS la espacializa con AirPods compatibles.',
  },
  {
    value: 'always',
    label: 'Siempre',
    detail: 'Siempre la versión Dolby Atmos, con cualquier salida.',
  },
  { value: 'off', label: 'Desactivado', detail: 'Siempre la versión estéreo original.' },
];

const JOB_STATES: Record<MusicDownloadState, string> = {
  queued: 'En cola',
  downloading: 'Descargando',
  tagging: 'Etiquetando',
  importing: 'Importando',
  done: 'En tu biblioteca',
  failed: 'Error',
};

function Section({
  title,
  footer,
  children,
}: {
  title: string;
  footer?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.card}>{children}</View>
      {!!footer && <Text style={styles.footer}>{footer}</Text>}
    </View>
  );
}

export default function SettingsScreen() {
  const queryClient = useQueryClient();
  const server = useSessionStore((state) => state.server);
  const user = useSessionStore((state) => state.user);
  const signOut = useSessionStore((state) => state.signOut);
  const settings = useSettingsStore();
  const offline = useOfflineLibrary();
  const isAdmin = user?.type === 'admin';
  const { data: jobs } = useMusicDownloadJobs({ enabled: isAdmin });

  const refreshJobs = () =>
    queryClient.invalidateQueries({ queryKey: musicLibraryKeys.downloads() });
  const retryJob = async (jobId: string) => {
    await musicLibraryApi.retryDownload(jobId);
    await refreshJobs();
  };
  const removeJob = async (jobId: string) => {
    await musicLibraryApi.cancelDownload(jobId).catch(() => undefined);
    await refreshJobs();
  };

  const confirmRemoveDownloads = () =>
    Alert.alert('Eliminar descargas', 'Se borrará toda la música descargada en este iPhone.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          downloads.removeAll();
          void player.refreshQueue();
        },
      },
    ]);

  const confirmClearHistory = () =>
    Alert.alert('Borrar historial', '¿Borrar todo lo que has escuchado?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await musicLibraryApi.clearHistory();
          await queryClient.invalidateQueries({ queryKey: musicLibraryKeys.recentlyPlayed() });
        },
      },
    ]);

  const confirmSignOut = () =>
    Alert.alert('Cerrar sesión', `¿Cerrar la sesión de ${user?.username} en ${server?.name}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cerrar sesión',
        style: 'destructive',
        onPress: () => {
          void SeerialPlayer.stop();
          usePlayerStore.setState({ queue: [], index: -1 });
          queryClient.clear();
          signOut();
        },
      },
    ]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Section title="Servidor">
        <View style={styles.row}>
          <SymbolView name="server.rack" size={18} tintColor={colors.accent} />
          <View style={styles.rowTexts}>
            <Text style={styles.rowLabel}>{server?.name}</Text>
            <Text style={styles.rowDetail}>{server?.url}</Text>
          </View>
        </View>
        <View style={styles.separator} />
        <View style={styles.row}>
          <SymbolView name="person.crop.circle" size={18} tintColor={colors.accent} />
          <Text style={[styles.rowLabel, styles.rowTexts]}>{user?.username}</Text>
        </View>
        <View style={styles.separator} />
        <Pressable onPress={confirmSignOut} style={styles.row}>
          <Text style={styles.destructive}>Cerrar sesión</Text>
        </Pressable>
      </Section>

      <Section
        title="Dolby Atmos"
        footer={ATMOS_OPTIONS.find((option) => option.value === settings.atmosMode)?.detail}
      >
        {ATMOS_OPTIONS.map((option, index) => (
          <View key={option.value}>
            {index > 0 && <View style={styles.separator} />}
            <Pressable
              onPress={() => settings.update({ atmosMode: option.value })}
              style={styles.row}
            >
              <Text style={[styles.rowLabel, styles.rowTexts]}>{option.label}</Text>
              {settings.atmosMode === option.value && (
                <SymbolView name="checkmark" size={16} tintColor={colors.accent} />
              )}
            </Pressable>
          </View>
        ))}
      </Section>

      <Section
        title="Reproducción"
        footer="Al terminar la cola, sigue con canciones parecidas del catálogo."
      >
        <View style={styles.row}>
          <Text style={[styles.rowLabel, styles.rowTexts]}>Reproducción automática</Text>
          <Switch
            value={settings.autoplay}
            onValueChange={(value) => settings.update({ autoplay: value })}
          />
        </View>
      </Section>

      <Section title="Letras">
        <View style={styles.row}>
          <Text style={[styles.rowLabel, styles.rowTexts]}>Mostrar traducción</Text>
          <Switch
            value={settings.showLyricsTranslation}
            onValueChange={(value) => settings.update({ showLyricsTranslation: value })}
          />
        </View>
        <View style={styles.separator} />
        <View style={styles.row}>
          <Text style={[styles.rowLabel, styles.rowTexts]}>Mostrar pronunciación</Text>
          <Switch
            value={settings.showLyricsPronunciation}
            onValueChange={(value) => settings.update({ showLyricsPronunciation: value })}
          />
        </View>
      </Section>

      <Section
        title="Descargas en este iPhone"
        footer={`${offline.tracks.length} canciones · ${formatBytes(offline.bytes)}${offline.pending > 0 ? ` · ${offline.pending} pendientes` : ''}`}
      >
        <View style={styles.row}>
          <Text style={[styles.rowLabel, styles.rowTexts]}>Descargar solo con Wi-Fi</Text>
          <Switch
            value={settings.downloadOnWifiOnly}
            onValueChange={(value) => {
              settings.update({ downloadOnWifiOnly: value });
              pumpDownloads();
            }}
          />
        </View>
        {offline.failed > 0 && (
          <>
            <View style={styles.separator} />
            <Pressable onPress={() => downloads.retryFailed()} style={styles.row}>
              <Text style={styles.action}>Reintentar {offline.failed} descargas fallidas</Text>
            </Pressable>
          </>
        )}
        <View style={styles.separator} />
        <Pressable onPress={confirmRemoveDownloads} style={styles.row}>
          <Text style={styles.destructive}>Eliminar todas las descargas</Text>
        </Pressable>
      </Section>

      {isAdmin && (
        <Section
          title="Añadido a la biblioteca"
          footer="Canciones del catálogo que el servidor descarga e importa en tu biblioteca."
        >
          {(jobs ?? []).length === 0 && (
            <View style={styles.row}>
              <Text style={styles.rowDetail}>Nada todavía. Usa el botón + en el catálogo.</Text>
            </View>
          )}
          {(jobs ?? []).slice(0, 25).map((job, index) => (
            <View key={job.id}>
              {index > 0 && <View style={styles.separator} />}
              <Pressable
                style={styles.row}
                onPress={() => job.state === 'failed' && void retryJob(job.id)}
                onLongPress={() => void removeJob(job.id)}
              >
                <View style={styles.rowTexts}>
                  <Text numberOfLines={1} style={styles.rowLabel}>
                    {job.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.rowDetail}>
                    {job.artist} · {JOB_STATES[job.state]}
                    {job.state === 'failed' && job.error ? ` · ${job.error}` : ''}
                  </Text>
                </View>
                {job.state === 'failed' ? (
                  <SymbolView name="arrow.clockwise" size={16} tintColor={colors.accent} />
                ) : job.state === 'done' ? (
                  <SymbolView
                    name="checkmark.circle.fill"
                    size={16}
                    tintColor={colors.tertiaryLabel}
                  />
                ) : (
                  <ActivityIndicator size="small" />
                )}
              </Pressable>
            </View>
          ))}
        </Section>
      )}

      <Section
        title="Historial"
        footer="Se usa para «Escuchado recientemente» y las recomendaciones."
      >
        <Pressable onPress={confirmClearHistory} style={styles.row}>
          <Text style={styles.destructive}>Borrar el historial de reproducción</Text>
        </Pressable>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.groupedBackground,
  },
  content: {
    padding: 20,
    paddingBottom: 60,
    gap: 26,
  },
  section: {
    gap: 7,
  },
  sectionTitle: {
    fontSize: 13,
    color: colors.secondaryLabel,
    textTransform: 'uppercase',
    paddingHorizontal: 16,
  },
  card: {
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: colors.secondaryBackground,
    overflow: 'hidden',
  },
  footer: {
    fontSize: 13,
    color: colors.secondaryLabel,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  rowTexts: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 17,
    color: colors.label,
  },
  rowDetail: {
    fontSize: 13,
    color: colors.secondaryLabel,
  },
  action: {
    fontSize: 17,
    color: colors.accent,
  },
  destructive: {
    fontSize: 17,
    color: '#FF453A',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
    backgroundColor: colors.separator,
  },
});
