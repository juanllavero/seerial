import { API, api } from '@seerial/api';
import { type BasicUser, type PersistedServer, setCookie } from '@seerial/domain';
import { KeyRound, Lock, Server, User, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import LoginButton from '../ui/login-button';
import LoginForm from '../ui/login-form';
import UserAvatar from './user-avatar';
import UserCard, { UserActionCard } from './user-card';

type View = 'profiles' | 'password' | 'manual' | 'addUser';

interface AuthResponse {
  token?: string;
  user?: BasicUser;
}

interface UserSelectorProps {
  server: PersistedServer;
  users: BasicUser[];
  onLogin: (user: BasicUser) => void;
}

/**
 * Fallback for when the browser drops the cookie: the client sends this token as a Bearer instead.
 * Done after `onLogin`, which clears any previous token.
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

function UserSelector({ server, users, onLogin }: UserSelectorProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [view, setView] = useState<View>(users.length > 0 ? 'profiles' : 'manual');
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

  // Without profiles the manual login is the first step and has no way back
  const backToProfiles =
    users.length > 0
      ? () => {
          setSelectedUser(null);
          openView('profiles');
        }
      : undefined;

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

  const formProps = { submitting, error, errorId };

  if (view === 'password' && selectedUser) {
    return (
      <PasswordView
        {...formProps}
        server={server}
        user={selectedUser}
        onSubmit={(password) =>
          void doLogin(selectedUser.username, password, t('loginWrongPassword'))
        }
        onBack={backToProfiles}
      />
    );
  }

  if (view === 'manual') {
    return (
      <div className="flex w-full flex-col items-center gap-10">
        <ManualView
          {...formProps}
          onSubmit={(username, password) =>
            void doLogin(username, password, t('loginWrongCredentials'))
          }
          onBack={backToProfiles}
        />
        {/* Only the very first user can be created from the login screen; afterwards an
            administrator manages users */}
        {users.length === 0 && (
          <LoginButton
            variant="ghost"
            label={t('loginCreateUser')}
            icon={<UserPlus size={18} className="shrink-0" />}
            onClick={() => openView('addUser')}
          />
        )}
      </div>
    );
  }

  if (view === 'addUser') {
    return (
      <CreateUserView
        {...formProps}
        onSubmit={(username, password, type) => void createUser(username, password, type)}
        onBack={() => openView(users.length > 0 ? 'profiles' : 'manual')}
      />
    );
  }

  return (
    <div className="flex w-full flex-col items-center">
      <ServerChip server={server} />
      <h1 className="mt-6 text-center text-4xl font-bold tracking-tight text-white sm:text-5xl">
        {t('loginWhoIsWatching')}
      </h1>
      <div className="mt-12 flex max-w-5xl flex-wrap justify-center gap-x-8 gap-y-10">
        {users.map((user) => (
          <UserCard
            key={user.id}
            user={user}
            serverUrl={server.url}
            onSelect={(chosen) => {
              setSelectedUser(chosen);
              openView('password');
            }}
          />
        ))}
        <UserActionCard
          label={t('loginOtherUser')}
          icon={<User size={56} />}
          onSelect={() => openView('manual')}
        />
      </div>
    </div>
  );
}

// ── Pieces ──────────────────────────────────────────────────────────────────

function ServerChip({ server }: { server: PersistedServer }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2 rounded-full bg-white/[0.06] py-1.5 pr-4 pl-1.5 ring-1 ring-white/10">
      <div className="flex size-7 items-center justify-center rounded-full bg-app-color/20 text-app-color">
        <Server size={15} />
      </div>
      <div className="text-sm text-white/60">
        {t('loginConnectedTo')} <b className="font-semibold text-white">{server.name}</b>
      </div>
    </div>
  );
}

function FormTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h1 className="text-4xl leading-tight font-bold tracking-tight text-white">{title}</h1>
      <div className="mt-2 text-base text-white/55">{subtitle}</div>
    </div>
  );
}

interface FormViewProps {
  submitting: boolean;
  error: string;
  errorId: number;
  onBack?: () => void;
}

function PasswordView({
  server,
  user,
  onSubmit,
  ...rest
}: FormViewProps & {
  server: PersistedServer;
  user: BasicUser;
  onSubmit: (password: string) => void;
}) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');

  return (
    <LoginForm
      {...rest}
      header={
        <div className="flex items-center gap-5">
          <UserAvatar
            user={user}
            serverUrl={server.url}
            className="size-24 text-4xl shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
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
          autoComplete: 'current-password',
          icon: <Lock size={20} />,
        },
      ]}
      submitLabel={t('loginSignIn')}
      onSubmit={() => onSubmit(password)}
    />
  );
}

function ManualView({
  onSubmit,
  ...rest
}: FormViewProps & { onSubmit: (username: string, password: string) => void }) {
  const { t } = useTranslation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  return (
    <LoginForm
      {...rest}
      header={<FormTitle title={t('loginManualTitle')} subtitle={t('loginManualHint')} />}
      fields={[
        {
          id: 'username',
          label: t('loginUsername'),
          value: username,
          onChange: setUsername,
          autoComplete: 'username',
          icon: <User size={20} />,
        },
        {
          id: 'password',
          label: t('loginPassword'),
          value: password,
          onChange: setPassword,
          type: 'password',
          autoComplete: 'current-password',
          icon: <Lock size={20} />,
        },
      ]}
      submitLabel={t('loginSignIn')}
      canSubmit={!!username.trim()}
      onSubmit={() => onSubmit(username.trim(), password)}
    />
  );
}

function CreateUserView({
  onSubmit,
  ...rest
}: FormViewProps & { onSubmit: (username: string, password: string, type: string) => void }) {
  const { t } = useTranslation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [type, setType] = useState<'normal' | 'admin'>('admin');

  return (
    <LoginForm
      {...rest}
      header={<FormTitle title={t('loginCreateUserTitle')} subtitle={t('loginCreateUserHint')} />}
      fields={[
        {
          id: 'username',
          label: t('loginUsername'),
          value: username,
          onChange: setUsername,
          autoComplete: 'username',
          icon: <User size={20} />,
        },
        {
          id: 'password',
          label: t('loginPassword'),
          value: password,
          onChange: setPassword,
          type: 'password',
          autoComplete: 'new-password',
          icon: <KeyRound size={20} />,
        },
      ]}
      extra={
        <div className="flex flex-col gap-2">
          <div className="pl-1 text-xs font-medium tracking-wider text-white/55 uppercase">
            {t('loginUserType')}
          </div>
          <div className="flex gap-2">
            <LoginButton
              label={t('loginUserTypeAdmin')}
              selected={type === 'admin'}
              onClick={() => setType('admin')}
            />
            <LoginButton
              label={t('loginUserTypeNormal')}
              selected={type === 'normal'}
              onClick={() => setType('normal')}
            />
          </div>
        </div>
      }
      submitLabel={t('loginCreate')}
      canSubmit={!!username.trim() && (type !== 'admin' || !!password.trim())}
      onSubmit={() => onSubmit(username.trim(), password, type)}
    />
  );
}

export default UserSelector;
