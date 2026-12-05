import { t } from 'i18next';

function NotFound() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="text-2xl font-bold">{t('notFound')}</div>
    </div>
  );
}

export default NotFound;
