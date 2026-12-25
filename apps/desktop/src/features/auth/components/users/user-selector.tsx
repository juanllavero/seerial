import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { API, api } from '@seerial/api';
import type { BasicUser, PersistedServer } from '@seerial/domain';
import { setCookie } from '@seerial/domain';
import { ArrowLeftRight, KeyRound, Lock, Server, User, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { findSavedAccount, type SavedAccount } from '@/shared/accounts/saved-accounts';
import { extractHostname } from '../servers/server-card';
import KeyboardForm from '../tv/keyboard-form';
import Spinner from '../tv/spinner';
import TvButton from '../tv/tv-button';
import { useInitialFocus } from '../tv/use-initial-focus';
import { useLoginBack } from '../tv/use-login-back';
import UserAvatar from './user-avatar';
import UserCard, { UserActionCard } from './user-card';

type View = 'profiles' | 'password' | 'manual' | 'addUser';

interface AuthResponse {
  token?: string;
  user?: BasicUser;
}

interface UserSelectorProps {
  server: PersistedServer;
  /** The profiles shown by the server; `null` while they are being asked. */
  users: BasicUser[] | null;
  onServerChange: () => void;
  onLogin: (user: BasicUser) => void;
  /** Opens a session saved on this device, without the password. */
  onResume: (account: SavedAccount) => void;
  /** Under the profiles (e.g. the way to the downloads). */
  footer?: React.ReactNode;
}

const userFocusKey = (user: BasicUser) => `login-user-${user.id}`;
const OTHER_USER_FOCUS_KEY = 'login-user-other';
const CREATE_USER_FOCUS_KEY = 'login-user-create';

/**
 * The cookie of the token is not kept by the webview of the installed app (macOS serves the app
 * from tauri://localhost), so the next request would go without a session and send the user back
 * to the login. Done after `onLogin`, which clears any previous token.
 */
function keepToken(token: string | undefined) {
  if (!token) return;
  try {
    localStorage.setItem('auth:token', token);
  } catch {
    /* ignore */
  }
}

/** Without an answer of the server the problem is the connection, not the password. */
const isConnectionError = (error: unknown) => !(error as { response?: unknown } | null)?.response;

function UserSelector({
  server,
  users,
  onServerChange,
  onLogin,
  onResume,
  footer,
}: UserSelectorProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [view, setView] = useState<View>('profiles');
  const [selectedUser, setSelectedUser] = useState<BasicUser | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errorId, setErrorId] = useState(0);

  const fail = (message: string) => {
    setError(message);
    setErrorId((id) => id + 1);
  };

  const openView = (next: View) => {
    setError('');
    setView(next);
  };

  const backToProfiles = () => {
    const from = selectedUser;
    const fromView = view;
    openView('profiles');
    setSelectedUser(null);
    // Back to the tile that was chosen
    let target = users?.[0] ? userFocusKey(users[0]) : OTHER_USER_FOCUS_KEY;
    if (from) target = userFocusKey(from);
    else if (fromView === 'manual') target = OTHER_USER_FOCUS_KEY;
    else if (fromView === 'addUser') target = CREATE_USER_FOCUS_KEY;
    window.requestAnimationFrame(() => setFocus(target));
  };

  const finishLogin = (response: AuthResponse) => {
    setCookie('token', response.token ?? '', 365);
    if (response.user) onLogin(response.user);
    keepToken(response.token);
    navigate('/home');
  };

  const doLogin = async (username: string, password: string, wrongMessage: string) => {
    setSubmitting(true);
    setError('');
    try {
      const response = await api.post<AuthResponse>(API.users.login, { username, password });
      finishLogin(response);
    } catch (loginError) {
      fail(isConnectionError(loginError) ? t('loginCannotConnect') : wrongMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const createUser = async (username: string, password: string, type: string) => {
    setSubmitting(true);
    setError('');
    try {
      const response = await api.post<AuthResponse>(API.users.create, { username, password, type });
      finishLogin(response);
    } catch (createError) {
      fail(isConnectionError(createError) ? t('loginCannotConnect') : t('loginCreateError'));
    } finally {
      setSubmitting(false);
    }
  };

  const selectProfile = (user: BasicUser) => {
    const saved = findSavedAccount(server.url, user.id);
    if (saved) {
      onResume(saved);
      return;
    }
    setSelectedUser(user);
    openView('password');
  };

  if (view === 'password' && selectedUser) {
    return (
      <PasswordView
        server={server}
        user={selectedUser}
        submitting={submitting}
        error={error}
        errorId={errorId}
        onSubmit={(password) =>
          void doLogin(selectedUser.username, password, t('loginWrongPassword'))
        }
        onBack={backToProfiles}
      />
    );
  }

  if (view === 'manual') {
    return (
      <ManualView
        submitting={submitting}
        error={error}
        errorId={errorId}
        onSubmit={(username, password) =>
          void doLogin(username, password, t('loginWrongCredentials'))
        }
        onBack={users && users.length === 0 ? onServerChange : backToProfiles}
      />
    );
  }

  if (view === 'addUser') {
    return (
      <CreateUserView
        submitting={submitting}
        error={error}
        errorId={errorId}
        onSubmit={(username, password, type) => void createUser(username, password, type)}
        onBack={backToProfiles}
      />
    );
  }

  return (
    <ProfilesView
      server={server}
      users={users}
      footer={footer}
      onSelect={selectProfile}
      onOtherUser={() => openView('manual')}
      onCreateUser={() => openView('addUser')}
      onServerChange={onServerChange}
    />
  );
}

// ── Profiles ────────────────────────────────────────────────────────────────

function ServerChip({ server }: { server: PersistedServer }) {
  const { t } = useTranslation();
  const name = server.name === server.url ? extractHostname(server.url) : server.name;
  return (
    <div className="flex items-center gap-[1.2dvh] rounded-full bg-white/[0.06] py-[0.8dvh] pr-[2dvh] pl-[1dvh] ring-1 ring-white/10">
      <div className="flex size-[3.6dvh] items-center justify-center rounded-full bg-app-color/20 text-app-color">
        <Server size="1.9dvh" />
      </div>
      <div className="text-[1.8dvh] text-white/60">
        {t('loginConnectedTo')} <b className="font-semibold text-white">{name}</b>
      </div>
    </div>
  );
}

function ProfilesView({
  server,
  users,
  footer,
  onSelect,
  onOtherUser,
  onCreateUser,
  onServerChange,
}: {
  server: PersistedServer;
  users: BasicUser[] | null;
  footer?: React.ReactNode;
  onSelect: (user: BasicUser) => void;
  onOtherUser: () => void;
  onCreateUser: () => void;
  onServerChange: () => void;
}) {
  const { t } = useTranslation();
  useLoginBack(onServerChange);

  if (users === null) {
    return (
      <div className="flex flex-col items-center gap-[2dvh] text-[2.2dvh] text-white/60">
        <Spinner size="4dvh" />
        <div>{t('loginLoadingProfiles')}</div>
      </div>
    );
  }

  return (
    <ProfilesRow
      server={server}
      users={users}
      footer={footer}
      onSelect={onSelect}
      onOtherUser={onOtherUser}
      onCreateUser={onCreateUser}
      onServerChange={onServerChange}
      title={t('loginWhoIsWatching')}
    />
  );
}

function ProfilesRow({
  server,
  users,
  footer,
  title,
  onSelect,
  onOtherUser,
  onCreateUser,
  onServerChange,
}: {
  server: PersistedServer;
  users: BasicUser[];
  footer?: React.ReactNode;
  title: string;
  onSelect: (user: BasicUser) => void;
  onOtherUser: () => void;
  onCreateUser: () => void;
  onServerChange: () => void;
}) {
  const { t } = useTranslation();
  // Only the very first user can be created from the login screen; afterwards an administrator
  // manages users
  const canCreate = users.length === 0;
  useInitialFocus(users[0] ? userFocusKey(users[0]) : OTHER_USER_FOCUS_KEY);

  return (
    <div className="flex w-full flex-col items-center">
      <ServerChip server={server} />
      <div className="mt-[3dvh] text-center text-[5.6dvh] leading-tight font-bold tracking-tight text-white">
        {users.length > 0 ? title : t('loginNoProfilesTitle')}
      </div>
      {users.length === 0 && (
        <div className="mt-[1.2dvh] text-center text-[2dvh] text-white/50">
          {t('loginNoProfilesHint')}
        </div>
      )}

      <div className="login-row -mx-[5dvw] flex w-dvw justify-center-safe gap-[4.4dvh] overflow-x-auto px-[8dvw] py-[6dvh]">
        {users.map((user) => (
          <UserCard
            key={user.id}
            focusKey={userFocusKey(user)}
            user={user}
            serverUrl={server.url}
            hasSavedSession={!!findSavedAccount(server.url, user.id)}
            onSelect={onSelect}
          />
        ))}
        <UserActionCard
          focusKey={OTHER_USER_FOCUS_KEY}
          label={t('loginOtherUser')}
          icon={<User size="7dvh" />}
          onSelect={onOtherUser}
        />
        {canCreate && (
          <UserActionCard
            focusKey={CREATE_USER_FOCUS_KEY}
            label={t('loginCreateUser')}
            icon={<UserPlus size="7dvh" />}
            onSelect={onCreateUser}
          />
        )}
      </div>

      <div className="flex items-center gap-[1.6dvh]">
        <TvButton
          focusKey="login-change-server"
          variant="ghost"
          label={t('loginChangeServer')}
          icon={<ArrowLeftRight size="2.4dvh" className="shrink-0" />}
          onPress={onServerChange}
        />
      </div>
      {footer}
    </div>
  );
}

// ── Forms ───────────────────────────────────────────────────────────────────

interface FormViewProps {
  submitting: boolean;
  error: string;
  errorId: number;
  onBack: () => void;
}

function FormTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <div className="text-[4.6dvh] leading-tight font-bold tracking-tight text-white">{title}</div>
      <div className="mt-[1dvh] text-[2dvh] text-white/55">{subtitle}</div>
    </div>
  );
}

function PasswordView({
  server,
  user,
  submitting,
  error,
  errorId,
  onSubmit,
  onBack,
}: FormViewProps & {
  server: PersistedServer;
  user: BasicUser;
  onSubmit: (password: string) => void;
}) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  useLoginBack(submitting ? undefined : onBack);

  return (
    <KeyboardForm
      id="login-password"
      header={
        <div className="flex items-center gap-[2.6dvh]">
          <UserAvatar
            user={user}
            serverUrl={server.url}
            className="size-[13dvh] text-[5.6dvh] shadow-[0_1.5dvh_4dvh_rgba(0,0,0,0.45)]"
          />
          <FormTitle title={user.username} subtitle={t('loginEnterPassword')} />
        </div>
      }
      fields={[
        {
          id: 'password',
          label: t('loginPassword'),
          value: password,
          onChange: setPassword,
          type: 'password',
          icon: <Lock size="2.6dvh" />,
        },
      ]}
      submitLabel={t('loginSignIn')}
      submitting={submitting}
      error={error}
      errorId={errorId}
      onSubmit={() => onSubmit(password)}
      onBack={onBack}
    />
  );
}

function ManualView({
  submitting,
  error,
  errorId,
  onSubmit,
  onBack,
}: FormViewProps & { onSubmit: (username: string, password: string) => void }) {
  const { t } = useTranslation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  useLoginBack(submitting ? undefined : onBack);

  return (
    <KeyboardForm
      id="login-manual"
      header={<FormTitle title={t('loginManualTitle')} subtitle={t('loginManualHint')} />}
      fields={[
        {
          id: 'username',
          label: t('loginUsername'),
          value: username,
          onChange: setUsername,
          icon: <User size="2.6dvh" />,
        },
        {
          id: 'password',
          label: t('loginPassword'),
          value: password,
          onChange: setPassword,
          type: 'password',
          icon: <Lock size="2.6dvh" />,
        },
      ]}
      submitLabel={t('loginSignIn')}
      canSubmit={!!username.trim()}
      submitting={submitting}
      error={error}
      errorId={errorId}
      onSubmit={() => onSubmit(username.trim(), password)}
      onBack={onBack}
    />
  );
}

function CreateUserView({
  submitting,
  error,
  errorId,
  onSubmit,
  onBack,
}: FormViewProps & { onSubmit: (username: string, password: string, type: string) => void }) {
  const { t } = useTranslation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [type, setType] = useState<'normal' | 'admin'>('admin');
  useLoginBack(submitting ? undefined : onBack);

  return (
    <KeyboardForm
      id="login-create"
      header={<FormTitle title={t('loginCreateUserTitle')} subtitle={t('loginCreateUserHint')} />}
      fields={[
        {
          id: 'username',
          label: t('loginUsername'),
          value: username,
          onChange: setUsername,
          icon: <User size="2.6dvh" />,
        },
        {
          id: 'password',
          label: t('loginPassword'),
          value: password,
          onChange: setPassword,
          type: 'password',
          icon: <KeyRound size="2.6dvh" />,
        },
      ]}
      extra={
        <div className="flex flex-col gap-[1.2dvh]">
          <div className="pl-[0.4dvh] text-[1.7dvh] font-medium tracking-wide text-white/45 uppercase">
            {t('loginUserType')}
          </div>
          <div className="flex gap-[1.2dvh]">
            <TvButton
              focusKey="login-create-type-admin"
              label={t('loginUserTypeAdmin')}
              selected={type === 'admin'}
              onPress={() => setType('admin')}
            />
            <TvButton
              focusKey="login-create-type-normal"
              label={t('loginUserTypeNormal')}
              selected={type === 'normal'}
              onPress={() => setType('normal')}
            />
          </div>
        </div>
      }
      submitLabel={t('loginCreate')}
      canSubmit={!!username.trim() && (type !== 'admin' || !!password.trim())}
      submitting={submitting}
      error={error}
      errorId={errorId}
      onSubmit={() => onSubmit(username.trim(), password, type)}
      onBack={onBack}
    />
  );
}

export default UserSelector;
