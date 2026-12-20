import { translatableLines } from '@seerial/domain';
import { type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  effectiveFormat,
  hasLyrics,
  isDirty,
  pronunciationCount,
  syncLevel,
  unsyncedCount,
} from './draft';
import { languageName } from './language-names';
import type { ScreenProps } from './types';
import { Chip, EditorShell, useScrollSelected } from './ui';
import { clampIndex, useEditorKeys } from './use-editor-keys';
import { loadLatencyMs, saveLatencyMs } from './use-sync-player';

type Row =
  | { kind: 'header'; id: string; label: string; chips?: ReactNode; note?: string }
  | {
      kind: 'action';
      id: string;
      label: string;
      detail?: string;
      onEnter: () => void;
      onPlusMinus?: (direction: 1 | -1) => void;
      onDelete?: () => void;
      deleteHint?: string;
    };

interface OverviewProps extends ScreenProps {
  onSave: () => void;
  onExit: () => void;
  saving: boolean;
  cursorId: string;
  setCursorId: (id: string) => void;
}

export default function OverviewScreen({
  draft,
  go,
  update,
  onSave,
  onExit,
  saving,
  cursorId,
  setCursorId,
  songTitle,
  notify,
}: OverviewProps) {
  const { t, i18n } = useTranslation();
  const [latency, setLatency] = useState(loadLatencyMs);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    const lyrics = hasLyrics(draft);
    const level = syncLevel(draft.doc);
    const format = effectiveFormat(draft);
    const lineCount = translatableLines(draft.doc).length;
    const pending = unsyncedCount(draft.doc);
    const pronCount = pronunciationCount(draft.doc);
    const dirty = isDirty(draft);

    // ── Original lyrics
    out.push({
      kind: 'header',
      id: 'h-original',
      label: t('leOriginalLyrics'),
      chips: lyrics ? (
        <>
          <Chip tone="accent">{format === 'ttml' ? 'TTML' : 'LRC'}</Chip>
          <Chip tone={level === 'syllable' ? 'good' : level === 'line' ? 'neutral' : 'warn'}>
            {t(`leSync_${level}`)}
          </Chip>
          <Chip>{t('leLineCount', { count: lineCount })}</Chip>
          {pending > 0 && <Chip tone="warn">{t('lePendingLines', { count: pending })}</Chip>}
          {format === 'ttml' && draft.sourceFormat === 'lrc' && (
            <Chip tone="warn">{t('leWillConvert')}</Chip>
          )}
        </>
      ) : (
        <Chip tone="warn">{t('leNoLyrics')}</Chip>
      ),
    });

    if (lyrics) {
      out.push(
        {
          kind: 'action',
          id: 'text',
          label: t('leViewEditText'),
          detail: t('leViewEditTextDetail'),
          onEnter: () => go({ name: 'text' }),
        },
        {
          kind: 'action',
          id: 'sync-line',
          label: t('leSyncLines'),
          detail: t('leSyncLinesDetail'),
          onEnter: () => go({ name: 'sync', level: 'line' }),
        },
        {
          kind: 'action',
          id: 'split',
          label: t('leSplitSyllables'),
          detail: t('leSplitSyllablesDetail'),
          onEnter: () => go({ name: 'text', split: true }),
        },
        {
          kind: 'action',
          id: 'sync-syllable',
          label: t('leSyncSyllables'),
          detail: t('leSyncSyllablesDetail'),
          onEnter: () => go({ name: 'sync', level: 'syllable' }),
        },
      );
      if (level !== 'none') {
        out.push({
          kind: 'action',
          id: 'review',
          label: t('leReview'),
          detail: t('leReviewDetail'),
          onEnter: () => go({ name: 'review' }),
        });
      }
      if (draft.format === 'lrc' && format === 'lrc') {
        out.push({
          kind: 'action',
          id: 'to-ttml',
          label: t('leConvertTtml'),
          detail: t('leConvertTtmlDetail'),
          onEnter: () => {
            update((d) => ({ ...d, format: 'ttml' }), { original: true });
            notify(t('leConverted'));
          },
        });
      }
      out.push({
        kind: 'action',
        id: 'latency',
        label: t('leLatency', { ms: latency }),
        detail: t('leLatencyDetail'),
        onEnter: () => undefined,
        onPlusMinus: (direction) => {
          const next = Math.max(0, Math.min(600, latency + direction * 10));
          setLatency(next);
          saveLatencyMs(next);
        },
      });

      // ── Pronunciation
      out.push({
        kind: 'header',
        id: 'h-pron',
        label: t('lePronunciation'),
        chips:
          pronCount > 0 ? (
            <Chip tone="good">
              {t('lePronunciationCount', { count: pronCount, total: lineCount })}
            </Chip>
          ) : (
            <Chip>{t('leNoPronunciation')}</Chip>
          ),
      });
      out.push({
        kind: 'action',
        id: 'pron',
        label: pronCount > 0 ? t('leEditPronunciation') : t('leAddPronunciation'),
        detail: t('leAddPronunciationDetail'),
        onEnter: () => go({ name: 'pronunciation' }),
      });

      // ── Translations
      out.push({ kind: 'header', id: 'h-trans', label: t('leTranslations') });
      for (const translation of draft.translations) {
        const name = languageName(translation.language, i18n.language);
        out.push({
          kind: 'action',
          id: `tr-${translation.language}`,
          label: `${name} (${translation.language})`,
          detail:
            confirmDelete === translation.language
              ? t('leConfirmDeleteTranslation')
              : t('leTranslationDetail', {
                  count: translation.texts.filter((x) => x && x !== '♪').length,
                  total: lineCount,
                }),
          onEnter: () => go({ name: 'translation', language: translation.language }),
          onDelete: () => {
            if (confirmDelete === translation.language) {
              update((d) => ({
                ...d,
                translations: d.translations.filter((x) => x.language !== translation.language),
                removed: d.files.some(
                  (f) => f.role === 'translation' && f.language === translation.language,
                )
                  ? [
                      ...d.removed,
                      { format: 'lrc', role: 'translation', language: translation.language },
                    ]
                  : d.removed,
              }));
              setConfirmDelete(null);
            } else {
              setConfirmDelete(translation.language);
            }
          },
        });
      }
      out.push({
        kind: 'action',
        id: 'add-translation',
        label: t('leAddTranslation'),
        detail: t('leAddTranslationDetail'),
        onEnter: () => go({ name: 'newTranslation' }),
      });
    } else {
      out.push({
        kind: 'action',
        id: 'create',
        label: t('leCreateLyrics'),
        detail: t('leCreateLyricsDetail'),
        onEnter: () => go({ name: 'create' }),
      });
    }

    // ── Save / exit
    out.push({ kind: 'header', id: 'h-end', label: songTitle });
    out.push({
      kind: 'action',
      id: 'save',
      label: saving ? t('leSaving') : t('leSave'),
      detail: dirty ? t('leSaveDetailDirty') : t('leSaveDetailClean'),
      onEnter: onSave,
    });
    out.push({ kind: 'action', id: 'exit', label: t('leExit'), onEnter: onExit });
    return out;
  }, [
    draft,
    t,
    i18n.language,
    go,
    update,
    notify,
    latency,
    confirmDelete,
    onSave,
    onExit,
    saving,
    songTitle,
  ]);

  const actions = rows.filter(
    (row): row is Extract<Row, { kind: 'action' }> => row.kind === 'action',
  );
  const index = Math.max(
    0,
    actions.findIndex((row) => row.id === cursorId),
  );
  const current = actions[index];
  const selectedRef = useScrollSelected<HTMLDivElement>(current?.id);

  useEditorKeys((key) => {
    if (key === 'up' || key === 'down') {
      setConfirmDelete(null);
      setCursorId(actions[clampIndex(index + (key === 'down' ? 1 : -1), actions.length)].id);
      return true;
    }
    if (key === 'enter') {
      current?.onEnter();
      return true;
    }
    if (key === 'plus' || key === 'minus') {
      current?.onPlusMinus?.(key === 'plus' ? 1 : -1);
      return true;
    }
    if (key === 'delete') {
      current?.onDelete?.();
      return true;
    }
    if (key === 'back') {
      if (confirmDelete) setConfirmDelete(null);
      else onExit();
      return true;
    }
    return false;
  });

  return (
    <EditorShell
      title={t('leTitle')}
      subtitle={songTitle}
      hints={[
        { keys: '↑ ↓', label: t('leKeyMove') },
        { keys: 'Enter', label: t('leKeySelect') },
        ...(current?.onPlusMinus ? [{ keys: '+ −', label: t('leKeyAdjust') }] : []),
        ...(current?.onDelete ? [{ keys: 'Del', label: t('leKeyDelete') }] : []),
        { keys: 'Esc', label: t('leKeyExit') },
      ]}
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-[6dvh] pb-[2dvh]">
        {rows.map((row) =>
          row.kind === 'header' ? (
            <div key={row.id} className="mt-[3dvh] mb-[1dvh]">
              <div className="text-[2.2dvh] font-semibold tracking-wide text-white/55 uppercase">
                {row.label}
              </div>
              {row.chips && (
                <div className="mt-[0.8dvh] flex flex-wrap gap-[0.8dvh]">{row.chips}</div>
              )}
            </div>
          ) : (
            <div
              key={row.id}
              ref={row.id === current?.id ? selectedRef : undefined}
              className={`mb-[0.6dvh] rounded-[1.4dvh] px-[2.4dvh] py-[1.5dvh] transition-colors ${
                row.id === current?.id ? 'bg-white text-black' : 'bg-white/5 text-white'
              }`}
            >
              <div className="text-[2.3dvh] font-medium">{row.label}</div>
              {row.detail && (
                <div
                  className={`text-[1.7dvh] ${row.id === current?.id ? 'text-black/65' : 'text-white/50'}`}
                >
                  {row.detail}
                </div>
              )}
            </div>
          ),
        )}
      </div>
    </EditorShell>
  );
}
