import type { BasicUser } from '@seerial/domain';
import { Crown } from 'lucide-react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import UserAvatar from './user-avatar';

const CIRCLE =
  'size-32 rounded-full transition-[transform,box-shadow] duration-200 ease-out sm:size-40 group-hover:scale-[1.08] group-focus-visible:scale-[1.08] group-hover:shadow-[0_0_0_4px_#03070b,0_0_0_8px_white,0_20px_50px_rgba(0,0,0,0.6)] group-focus-visible:shadow-[0_0_0_4px_#03070b,0_0_0_8px_white,0_20px_50px_rgba(0,0,0,0.6)] shadow-[0_12px_32px_rgba(0,0,0,0.4)]';

const NAME =
  'w-full truncate text-center text-lg font-semibold text-white/60 transition-colors group-hover:text-white group-focus-visible:text-white';

const CARD =
  'group flex w-36 shrink-0 cursor-pointer flex-col items-center gap-5 outline-none sm:w-44';

interface UserCardProps {
  user: BasicUser;
  serverUrl: string;
  onSelect: (user: BasicUser) => void;
}

function UserCard({ user, serverUrl, onSelect }: UserCardProps) {
  const { t } = useTranslation();
  return (
    <button type="button" onClick={() => onSelect(user)} className={CARD}>
      <div className={`relative ${CIRCLE}`}>
        <UserAvatar user={user} serverUrl={serverUrl} className="size-full text-6xl" />
        {user.type === 'admin' && (
          <div
            title={t('loginUserTypeAdmin')}
            className="absolute top-1 right-1 flex size-9 items-center justify-center rounded-full bg-amber-300 text-amber-950 shadow-lg"
          >
            <Crown size={18} />
          </div>
        )}
      </div>
      <div className={NAME}>{user.username}</div>
    </button>
  );
}

/** Another tile of the row of profiles, with an icon instead of the picture. */
export const UserActionCard = memo(function UserActionCard({
  label,
  icon,
  onSelect,
}: {
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
}) {
  return (
    <button type="button" onClick={onSelect} className={CARD}>
      <div
        className={`flex items-center justify-center border-2 border-dashed border-white/20 bg-white/[0.04] text-white/60 group-hover:border-transparent group-hover:bg-white group-hover:text-black group-focus-visible:border-transparent group-focus-visible:bg-white group-focus-visible:text-black ${CIRCLE}`}
      >
        {icon}
      </div>
      <div className={NAME}>{label}</div>
    </button>
  );
});

export default memo(UserCard);
