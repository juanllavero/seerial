import { setFocus } from '@noriginmedia/norigin-spatial-navigation';

/** Marks an element (which needs a `data-focus-key`) as a row of a menu. */
export const MENU_ROW_ATTRIBUTE = { 'data-menu-row': true } as const;

/** The rows of the menu a row is in, in order. The rows are siblings of each other. */
export function getMenuRows(row: HTMLElement): HTMLElement[] {
  return [...(row.parentElement?.children ?? [])].filter(
    (element): element is HTMLElement =>
      element instanceof HTMLElement &&
      element.dataset.menuRow !== undefined &&
      !element.matches(':disabled'),
  );
}

/**
 * Up on the first row of a menu goes to the last one, and down on the last one to the first.
 * A key that is being held stops at the end instead, so a long list does not go round and round.
 * Returns `true` when it moved the focus.
 */
export function wrapMenuFocus(
  row: HTMLElement | null,
  direction: string,
  isHeld: boolean,
): boolean {
  if (!row || isHeld || (direction !== 'up' && direction !== 'down')) return false;

  const rows = getMenuRows(row);
  const [from, to] = direction === 'up' ? [rows[0], rows.at(-1)] : [rows.at(-1), rows[0]];
  if (row !== from || !to?.dataset.focusKey || to === from) return false;

  setFocus(to.dataset.focusKey);
  return true;
}
