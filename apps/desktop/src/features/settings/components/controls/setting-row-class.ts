/** Shared look of the rows of the settings: the focus is the white outline of the cards. */
export function getSettingRowClass(focused: boolean, editing = false): string {
  const state = editing
    ? 'bg-white/22 ring-[0.22dvh] ring-white ring-inset'
    : focused
      ? 'bg-white/13 ring-[0.22dvh] ring-white ring-inset'
      : 'hover:bg-white/5';
  return `w-full cursor-pointer rounded-[1.4dvh] px-[1.8dvh] py-[1.3dvh] text-left ${state}`;
}

export const SETTING_DESCRIPTION_CLASS = 'text-[1.5dvh] text-white/65 leading-snug';
