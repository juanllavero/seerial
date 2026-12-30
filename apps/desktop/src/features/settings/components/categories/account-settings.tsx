import { useServerStore } from '@seerial/stores';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  forgetAccount,
  getAccountId,
  getSavedAccounts,
  type SavedAccount,
  signInToAnotherServer,
  signInWithAnotherUser,
  switchToAccount,
} from '@/shared/accounts/saved-accounts';
import { Tertiary } from '@/shared/components/text';
import SettingAction from '../controls/setting-action';
import SettingSelect from '../controls/setting-select';
import SettingsGroup from '../settings-group';

function AccountSettings() {
  const { t } = useTranslation();
  const server = useServerStore((state) => state.selectedServer);
  const user = useServerStore((state) => state.currentUser);
  const [accounts, setAccounts] = useState(getSavedAccounts);

  const currentId = server && user ? getAccountId({ server, user }) : undefined;
  const otherAccounts = accounts.filter((account) => getAccountId(account) !== currentId);

  const handleAccountAction = (account: SavedAccount, action: string) => {
    if (action === 'use') {
      void switchToAccount(account);
    } else {
      forgetAccount(getAccountId(account));
      setAccounts(getSavedAccounts());
    }
  };

  return (
    <SettingsGroup>
      <SettingAction
        focusKey="settings-account-user"
        label={t('accountSwitchUser')}
        value={user?.username ?? ''}
        onPress={() => void signInWithAnotherUser()}
      />
      <SettingAction
        focusKey="settings-account-server"
        label={t('accountChangeServer')}
        description={server?.url}
        value={server?.name ?? ''}
        onPress={() => void signInToAnotherServer()}
      />

      {otherAccounts.length > 0 && (
        <>
          <Tertiary className="px-[1.8dvh] pt-[1.8dvh] pb-[0.7dvh] font-semibold text-white/75">
            {t('accountSaved')}
          </Tertiary>
          {otherAccounts.map((account, index) => (
            <SettingSelect
              key={getAccountId(account)}
              focusKey={`settings-account-saved-${index}`}
              label={account.user.username}
              description={`${account.server.name} · ${account.server.url}`}
              value=""
              options={[
                { label: t('accountUse'), value: 'use' },
                { label: t('accountForget'), value: 'forget' },
              ]}
              onChange={(action) => handleAccountAction(account, action)}
            />
          ))}
        </>
      )}
    </SettingsGroup>
  );
}

export default memo(AccountSettings);
