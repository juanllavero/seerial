import { resolveAppLanguage } from '@seerial/domain';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import langs from './langs';
import { en, es } from './languages/index';

// A language chosen in the settings is applied over this one (see `updateAppLanguage`)
const systemLanguage = resolveAppLanguage(
  navigator.languages,
  langs.map((lang) => lang.key),
);
document.documentElement.lang = systemLanguage;

i18n.use(initReactI18next).init({
  lng: systemLanguage,
  fallbackLng: 'en',
  resources: {
    en,
    'es-ES': es,
  },
});
