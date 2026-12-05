import { SettingsSection } from '@seerial/domain';
import { useTranslation } from 'react-i18next';
import { shallow } from 'zustand/shallow';
import { useSettingsStore } from '@/features/settings';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '../../../../../shared/ui/sidebar';

const ClientSettings = () => {
  const { t } = useTranslation();
  const { settingsSection, setSettingsSection } = useSettingsStore(
    (state) => ({
      settingsSection: state.settingsSection,
      setSettingsSection: state.setSettingsSection,
    }),
    shallow,
  );
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{t('client')}</SidebarGroupLabel>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            asChild
            tooltip={t('generalButton')}
            onClick={() => setSettingsSection(SettingsSection.ClientGeneral)}
            className={`${settingsSection === SettingsSection.ClientGeneral ? 'bg-accent' : ''}`}
          >
            <span
              style={{
                color:
                  settingsSection === SettingsSection.ClientGeneral ? 'var(--app-color)' : 'white',
              }}
            >
              {t('generalButton')}
            </span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarGroup>
  );
};

export default ClientSettings;
