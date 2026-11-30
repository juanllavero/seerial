import type { UserDTO } from '@seerial/domain';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSessionStore } from '@/shared/session/session-store';
import { colors } from '@/shared/theme/colors';
import {
  fetchServerInfo,
  fetchServerUsers,
  login,
  normalizeServerUrl,
  type ServerInfo,
} from './connect-api';

type Step = 'server' | 'user';

export default function ConnectScreen() {
  const savedServer = useSessionStore((state) => state.server);
  const signIn = useSessionStore((state) => state.signIn);

  const [step, setStep] = useState<Step>(savedServer ? 'user' : 'server');
  const [address, setAddress] = useState(savedServer?.url ?? '');
  const [server, setServer] = useState<ServerInfo | null>(savedServer);
  const [users, setUsers] = useState<UserDTO[]>([]);
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (step !== 'user' || !server || usersLoaded) return;
    let cancelled = false;
    void fetchServerUsers(server.url).then((list) => {
      if (cancelled) return;
      setUsers(list);
      setUsersLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [step, server, usersLoaded]);

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      const info = await fetchServerInfo(normalizeServerUrl(address));
      setServer(info);
      setAddress(info.url);
      setUsersLoaded(false);
      setStep('user');
    } catch (connectError) {
      setError((connectError as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const signInWithPassword = async () => {
    if (!server || !username.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const result = await login(server.url, username.trim(), password);
      signIn(
        server,
        {
          id: result.user.id,
          username: result.user.username,
          type: result.user.type,
          avatar: result.user.avatar ?? null,
          allowDownloads: result.user.allowDownloads,
        },
        result.token,
      );
    } catch (loginError) {
      setError((loginError as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SymbolView name="music.note" size={56} tintColor={colors.accent} />
        <Text style={styles.title}>Seerial Music</Text>

        {step === 'server' ? (
          <>
            <Text style={styles.subtitle}>
              Escribe la dirección de tu servidor Seerial (por ejemplo 192.168.1.10 o
              https://musica.midominio.com).
            </Text>
            <TextInput
              value={address}
              onChangeText={setAddress}
              placeholder="192.168.1.10:34200"
              placeholderTextColor={colors.tertiaryLabel}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="go"
              onSubmitEditing={connect}
              style={styles.input}
            />
            <PrimaryButton
              label="Conectar"
              busy={busy}
              disabled={!address.trim()}
              onPress={connect}
            />
          </>
        ) : (
          <>
            <Pressable onPress={() => setStep('server')} style={styles.serverChip}>
              <SymbolView name="server.rack" size={14} tintColor={colors.secondaryLabel} />
              <Text style={styles.serverName}>{server?.name}</Text>
              <Text style={styles.change}>Cambiar</Text>
            </Pressable>

            {users.length > 0 && (
              <View style={styles.users}>
                {users.map((user) => (
                  <Pressable
                    key={user.id}
                    onPress={() => setUsername(user.username)}
                    style={[styles.userChip, username === user.username && styles.userChipSelected]}
                  >
                    <Text
                      style={[
                        styles.userText,
                        username === user.username && styles.userTextSelected,
                      ]}
                    >
                      {user.username}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            <TextInput
              value={username}
              onChangeText={setUsername}
              placeholder="Usuario"
              placeholderTextColor={colors.tertiaryLabel}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="username"
              style={styles.input}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Contraseña"
              placeholderTextColor={colors.tertiaryLabel}
              secureTextEntry
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={signInWithPassword}
              style={styles.input}
            />
            <PrimaryButton
              label="Iniciar sesión"
              busy={busy}
              disabled={!username.trim()}
              onPress={signInWithPassword}
            />
          </>
        )}

        {!!error && <Text style={styles.error}>{error}</Text>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PrimaryButton({
  label,
  busy,
  disabled,
  onPress,
}: {
  label: string;
  busy: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || disabled}
      style={({ pressed }) => [styles.button, (pressed || disabled) && styles.buttonDimmed]}
    >
      {busy ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'stretch',
    gap: 14,
    padding: 28,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.label,
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    color: colors.secondaryLabel,
    textAlign: 'center',
    marginBottom: 6,
  },
  input: {
    height: 50,
    borderRadius: 12,
    borderCurve: 'continuous',
    paddingHorizontal: 16,
    fontSize: 17,
    color: colors.label,
    backgroundColor: colors.secondaryBackground,
  },
  button: {
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    marginTop: 6,
  },
  buttonDimmed: {
    opacity: 0.6,
  },
  buttonText: {
    color: 'white',
    fontSize: 17,
    fontWeight: '600',
  },
  serverChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: colors.fill,
  },
  serverName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.label,
  },
  change: {
    fontSize: 15,
    color: colors.accent,
  },
  users: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  userChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 18,
    backgroundColor: colors.fill,
  },
  userChipSelected: {
    backgroundColor: colors.accent,
  },
  userText: {
    fontSize: 15,
    color: colors.label,
  },
  userTextSelected: {
    color: 'white',
    fontWeight: '600',
  },
  error: {
    fontSize: 14,
    color: '#FF453A',
    textAlign: 'center',
  },
});
