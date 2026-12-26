import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import type { BasicUser } from '@seerial/domain';
import { Crown, KeyRound } from 'lucide-react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import UserAvatar from './user-avatar';

const CIRCLE = 'size-[19dvh] rounded-full transition-[transform,box-shadow] duration-200 ease-out';

function circleFocus(focused: boolean) {
  return focused
    ? 'scale-[1.1] shadow-[0_0_0_0.5dvh_#03070b,0_0_0_1dvh_white,0_2.5dvh_6dvh_rgba(0,0,0,0.6)]'
    : 'shadow-[0_1.5dvh_4dvh_rgba(0,0,0,0.4)]';
}

function reveal(element: HTMLElement | null) {
  element?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
}

interface UserCardProps {
  focusKey: string;
  user: BasicUser;
  serverUrl: string;
  /** Its session is saved on this device: it opens without the password. */
  hasSavedSession: boolean;
  onSelect: (user: BasicUser) => void;
}

function UserCard({ focusKey, user, serverUrl, hasSavedSession, onSelect }: UserCardProps) {
  const { t } = useTranslation();
  const { ref, focused, focusSelf } = useFocusable<object, HTMLButtonElement>({
    focusKey,
    onEnterPress: () => onSelect(user),
    onFocus: () => reveal(ref.current),
  });

  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      data-focus-key={focusKey}
      onMouseEnter={() => focusSelf()}
      onClick={() => onSelect(user)}
      className="flex w-[22dvh] shrink-0 flex-col items-center gap-[3dvh]"
    >
      <div className={`relative ${CIRCLE} ${circleFocus(focused)}`}>
        <UserAvatar user={user} serverUrl={serverUrl} className="size-full text-[8dvh]" />
        {user.type === 'admin' && (
          <div className="absolute top-[0.6dvh] right-[0.6dvh] flex size-[4.6dvh] items-center justify-center rounded-full bg-amber-300 text-amber-950 shadow-lg">
            <Crown size="2.4dvh" />
          </div>
        )}
        {hasSavedSession && (
          <div className="absolute right-[0.6dvh] bottom-[0.6dvh] flex size-[4.6dvh] items-center justify-center rounded-full bg-emerald-400 text-emerald-950 shadow-lg">
            <KeyRound size="2.2dvh" />
          </div>
        )}
      </div>
      <div className="flex h-[6dvh] w-full flex-col items-center">
        <div
          className={`w-full truncate text-center text-[2.6dvh] font-semibold transition-colors ${
            focused ? 'text-white' : 'text-white/60'
          }`}
        >
          {user.username}
        </div>
        {focused && (
          <div className="mt-[0.4dvh] text-[1.6dvh] text-white/50">
            {hasSavedSession ? t('loginSavedSession') : t('loginPasswordRequired')}
          </div>
        )}
      </div>
    </button>
  );
}

/** Another tile of the row of profiles, with an icon instead of the picture. */
export const UserActionCard = memo(function UserActionCard({
  focusKey,
  label,
  icon,
  onSelect,
}: {
  focusKey: string;
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
}) {
  const { ref, focused, focusSelf } = useFocusable<object, HTMLButtonElement>({
    focusKey,
    onEnterPress: onSelect,
    onFocus: () => reveal(ref.current),
  });

  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      data-focus-key={focusKey}
      onMouseEnter={() => focusSelf()}
      onClick={onSelect}
      className="flex w-[22dvh] shrink-0 flex-col items-center gap-[3dvh]"
    >
      <div
        className={`flex items-center justify-center ${CIRCLE} ${circleFocus(focused)} ${
          focused
            ? 'bg-white text-black'
            : 'border-[0.3dvh] border-dashed border-white/20 bg-white/[0.04] text-white/60'
        }`}
      >
        {icon}
      </div>
      <div className="flex h-[6dvh] w-full flex-col items-center">
        <div
          className={`w-full truncate text-center text-[2.6dvh] font-semibold transition-colors ${
            focused ? 'text-white' : 'text-white/60'
          }`}
        >
          {label}
        </div>
      </div>
    </button>
  );
});

export default memo(UserCard);
