import type { BasicUser } from '@seerial/domain';
import { memo, useState } from 'react';

/** Colours of the profiles without a picture: the same user always gets the same one. */
const GRADIENTS = [
  'from-sky-400 to-indigo-600',
  'from-teal-300 to-cyan-700',
  'from-rose-400 to-fuchsia-700',
  'from-amber-300 to-orange-600',
  'from-emerald-300 to-green-700',
  'from-violet-400 to-purple-700',
  'from-pink-300 to-rose-600',
  'from-lime-300 to-emerald-600',
];

function gradientOf(seed: string): string {
  let hash = 0;
  for (const character of seed) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return GRADIENTS[Math.abs(hash) % GRADIENTS.length];
}

/** The servers keep the path of the picture: it is asked to the server it belongs to. */
function avatarSrc(avatar: string, serverUrl?: string): string {
  if (/^(https?:|data:|blob:)/.test(avatar) || !serverUrl) return avatar;
  return `${serverUrl}${avatar.startsWith('/') ? '' : '/'}${avatar}`;
}

interface UserAvatarProps {
  user: Pick<BasicUser, 'id' | 'username' | 'avatar'>;
  serverUrl?: string;
  className?: string;
}

function UserAvatar({ user, serverUrl, className = '' }: UserAvatarProps) {
  const [failed, setFailed] = useState(false);
  const initial = user.username.trim().charAt(0).toUpperCase() || '?';

  if (user.avatar && !failed) {
    return (
      <img
        src={avatarSrc(user.avatar, serverUrl)}
        alt={user.username}
        draggable={false}
        onError={() => setFailed(true)}
        // The width comes from the classes; the global `img { height: 100% }` rule (unlayered)
        // would beat a height class
        style={{ height: 'auto', aspectRatio: '1 / 1' }}
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-linear-to-br font-semibold text-white ${gradientOf(
        user.id || user.username,
      )} ${className}`}
    >
      {initial}
    </div>
  );
}

export default memo(UserAvatar);
