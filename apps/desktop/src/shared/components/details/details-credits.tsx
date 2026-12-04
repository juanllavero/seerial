import { useTranslation } from 'react-i18next';
import { Field } from './details-file-info';
import type { DetailsCredit } from './details-info.types';

/** Who made the content, shown without a title. Credits with no names are left out. */
function DetailsCredits({ credits }: { credits: DetailsCredit[] }) {
  const { t } = useTranslation();
  const available = credits.filter((credit) => credit.names?.length);

  if (available.length === 0) {
    return null;
  }

  return (
    <div className="grid w-full grid-cols-4 gap-x-6 gap-y-[1dvh]">
      {available.map((credit) => (
        <Field key={credit.labelKey} label={t(credit.labelKey)} value={credit.names?.join(', ')} />
      ))}
    </div>
  );
}

export default DetailsCredits;
