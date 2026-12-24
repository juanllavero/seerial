import { lineText, round3, shiftDoc, translatableLines } from '@seerial/domain';
import { type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type Draft,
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
import { loadLatencyMs, MAX_LATENCY_MS, saveLatencyMs } from './use-sync-player';

type Row =
  | { kind: 'header'; id: string; label: string; chips?: ReactNode; note?: string }
  | {
      kind: 'action';
      id: string;
      label: string;
      detail?: string;
      /** The key that goes there from anywhere */
      shortcut?: string;
      onEnter: () => void;
      onPlusMinus?: (direction: 1 | -1) => void;
      /** Left and right: the same adjustment in bigger steps */
      onSide?: (direction: 1 | -1) => void;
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

const SYMBOLS = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

/** The next thing that makes sense to do with these lyrics */
function recommendedStep(draft: Draft): string {
  if (!hasLyrics(draft)) return 'create';
  const level = syncLevel(draft.doc);
  const lines = translatableLines(draft.doc);
  const needsPronunciation =
    lines.some((l) => SYMBOLS.test(lineText(l))) &&
    pronunciationCount(draft.doc) < lines.length / 2;

  if (level === 'none') return 'sync-line';
  if (needsPronunciation) return 'pron';
  if (level === 'line' || unsyncedCount(draft.doc) > 0) return 'sync-syllable';
  const bgPending = draft.doc.lines.some((l) =>
    l.background.some((s) => s.start === null || s.end === null),
  );
  if (bgPending) return 'sync-bg';
  return isDirty(draft) ? 'save' : 'review';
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
    const hasBackgroundVoices = draft.doc.lines.some((l) => l.background.length > 0);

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
          shortcut: '1',
          label: t('leViewEditText'),
          detail: t('leViewEditTextDetail'),
          onEnter: () => go({ name: 'text' }),
        },
        {
          kind: 'action',
          id: 'sync-line',
          shortcut: '2',
          label: t('leSyncLines'),
          detail: t('leSyncLinesDetail'),
          onEnter: () => go({ name: 'sync', level: 'line' }),
        },
        {
          kind: 'action',
          id: 'split',
          shortcut: '3',
          label: t('leSplitSyllables'),
          detail: t('leSplitSyllablesDetail'),
          onEnter: () => go({ name: 'text', split: true }),
        },
        {
          kind: 'action',
          id: 'sync-syllable',
          shortcut: '4',
          label: t('leSyncSyllables'),
          detail: t('leSyncSyllablesDetail'),
          onEnter: () => go({ name: 'sync', level: 'syllable' }),
        },
      );
      if (hasBackgroundVoices) {
        out.push({
          kind: 'action',
          id: 'sync-bg',
          shortcut: '7',
          label: t('leSyncBackground'),
          detail: t('leSyncBackgroundDetail'),
          onEnter: () => go({ name: 'sync', level: 'background' }),
        });
      }
      if (level !== 'none') {
        out.push({
          kind: 'action',
          id: 'review',
          shortcut: '8',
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
      if (level !== 'none') {
        const shiftBy = (seconds: number) => {
          update(
            (d) => {
              const moved = shiftDoc(d.doc, seconds);
              if (moved.applied === 0) return d;
              return {
                ...d,
                doc: moved.doc,
                shift: round3(d.shift + moved.applied),
                // Their times come from the lines of the original
                translations: d.translations.map((x) => ({ ...x, dirty: true })),
              };
            },
            { original: true },
          );
        };
        const shown = `${draft.shift > 0 ? '+' : ''}${draft.shift.toFixed(1)}`;
        out.push({
          kind: 'action',
          id: 'shift',
          label: t('leShift', { value: shown }),
          detail: t('leShiftDetail'),
          onEnter: () => undefined,
          onPlusMinus: (direction) => shiftBy(direction * 0.1),
          onSide: (direction) => shiftBy(direction),
        });
      }
      const changeLatency = (ms: number) => {
        const next = Math.max(0, Math.min(MAX_LATENCY_MS, latency + ms));
        setLatency(next);
        saveLatencyMs(next);
      };
      out.push({
        kind: 'action',
        id: 'latency',
        label: t('leLatency', { ms: latency }),
        detail: t('leLatencyDetail'),
        onEnter: () => undefined,
        onPlusMinus: (direction) => changeLatency(direction * 10),
        onSide: (direction) => changeLatency(direction * 50),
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
        shortcut: '5',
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
          shortcut: translation === draft.translations[0] ? '6' : undefined,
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
        shortcut: '6',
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
      shortcut: 'Ctrl+S',
      label: saving ? t('leSaving') : t('leSave'),
      detail: dirty ? t('leSaveDetailDirty') : t('leSaveDetailClean'),
      onEnter: onSave,
    });
    out.push({ kind: 'action', id: 'exit', label: t('leExit'), shortcut: 'Esc', onEnter: onExit });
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

  const recommended = recommendedStep(draft);
  const actions = rows.filter(
    (row): row is Extract<Row, { kind: 'action' }> => row.kind === 'action',
  );
  const found = actions.findIndex((row) => row.id === cursorId);
  // The first time, the cursor is on the step that makes the most sense now
  const index =
    found >= 0
      ? found
      : Math.max(
          0,
          actions.findIndex((row) => row.id === recommended),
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
    if (key === 'plus' || key === 'minus' || key === 'delete') {
      if (key !== 'delete' && current?.onPlusMinus) current.onPlusMinus(key === 'plus' ? 1 : -1);
      else if (key !== 'plus') current?.onDelete?.();
      return true;
    }
    if (key === 'left' || key === 'right') {
      current?.onSide?.(key === 'right' ? 1 : -1);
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
      subtitle={isDirty(draft) ? `${songTitle} · ● ${t('leUnsavedShort')}` : songTitle}
      hints={[
        { keys: '↑ ↓', label: t('leKeyMove') },
        { keys: 'Enter', label: t('leKeySelect') },
        { keys: '1-8', label: t('leKeyGoStep') },
        { keys: 'Ctrl+S', label: t('leKeySave') },
        ...(current?.onPlusMinus ? [{ keys: '+ −', label: t('leKeyAdjust') }] : []),
        ...(current?.onSide ? [{ keys: '← →', label: t('leKeyAdjustBig') }] : []),
        ...(current?.onDelete ? [{ keys: 'Supr', label: t('leKeyDelete') }] : []),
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
                row.id === current?.id
                  ? 'bg-white/16 text-white ring-1 ring-white/30 ring-inset'
                  : 'bg-white/5 text-white'
              }`}
            >
              <div className="flex items-center gap-[1.2dvh] text-[2.3dvh] font-medium">
                {row.label}
                {row.id === recommended && <Chip tone="accent">{t('leRecommended')}</Chip>}
                {row.shortcut && (
                  <kbd className="ml-auto rounded-[0.8dvh] border border-white/25 bg-white/10 px-[1dvh] py-[0.2dvh] text-[1.5dvh] font-bold">
                    {row.shortcut}
                  </kbd>
                )}
              </div>
              {row.detail && (
                <div
                  className={`text-[1.7dvh] ${row.id === current?.id ? 'text-white/70' : 'text-white/50'}`}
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
