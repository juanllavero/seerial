import type { Draft } from './draft';
import type { Screen } from './types';

/** A place of the editor that a number key goes to from anywhere. */
export interface Step {
  /** The digit that goes there; 0 is the summary */
  number: number;
  /** Text key of its name */
  label: string;
  screen: Screen;
}

/** The steps there are for these lyrics, in the order they are usually done. */
export function stepsFor(draft: Draft): Step[] {
  const steps: Step[] = [
    { number: 0, label: 'leStepOverview', screen: { name: 'overview' } },
    { number: 1, label: 'leStepText', screen: { name: 'text' } },
    { number: 2, label: 'leStepLines', screen: { name: 'sync', level: 'line' } },
    { number: 3, label: 'leStepSplit', screen: { name: 'text', split: true } },
    { number: 4, label: 'leStepSyllables', screen: { name: 'sync', level: 'syllable' } },
    { number: 5, label: 'leStepPronunciation', screen: { name: 'pronunciation' } },
    {
      number: 6,
      label: 'leStepTranslation',
      screen: draft.translations[0]
        ? { name: 'translation', language: draft.translations[0].language }
        : { name: 'newTranslation' },
    },
  ];
  if (draft.doc.lines.some((l) => l.background.length > 0)) {
    steps.push({ number: 7, label: 'leStepChorus', screen: { name: 'sync', level: 'background' } });
  }
  steps.push({ number: 8, label: 'leStepReview', screen: { name: 'review' } });
  return steps;
}

/** The number of the step a screen belongs to, or null when it belongs to none (creating) */
export function stepNumberOf(screen: Screen): number | null {
  switch (screen.name) {
    case 'overview':
      return 0;
    case 'text':
      return screen.split ? 3 : 1;
    case 'sync':
      return screen.level === 'line' ? 2 : screen.level === 'syllable' ? 4 : 7;
    case 'pronunciation':
      return 5;
    case 'translation':
    case 'newTranslation':
      return 6;
    case 'review':
      return 8;
    default:
      return null;
  }
}
