import { memo } from 'react';
import { useRomanized } from '@/shared/utils/romanize';

/** A text that shows its Japanese in romaji (when the setting is on). */
function Romanized({ text }: { text: string }) {
  return <>{useRomanized(text)}</>;
}

export default memo(Romanized);
