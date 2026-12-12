import { useTranslation } from 'react-i18next';
import LabeledInputWrapper from '@/shared/forms/labeled-input-wrapper';
import { useIsTablet } from '@/shared/hooks/use-tablet';
import { Checkbox } from '@/shared/ui/checkbox';
import FlexBox from '@/shared/ui/flex-box';
import { Input } from '@/shared/ui/input';

interface CollectionInfoTabProps {
  title: string;
  setTitle: (name: string) => void;
  description: string;
  setDescription: (year: string) => void;
  /** Its movies show the title next to the logo. Not given: the option is not shown */
  showTitlesWithLogo?: boolean;
  setShowTitlesWithLogo?: (show: boolean) => void;
}

function CollectionInfoTab({
  title,
  setTitle,
  description,
  setDescription,
  showTitlesWithLogo,
  setShowTitlesWithLogo,
}: CollectionInfoTabProps) {
  const { t } = useTranslation();
  const isTablet = useIsTablet();

  return (
    <FlexBox
      direction="column"
      gap={1}
      justify="start"
      align="center"
      height={isTablet ? '25rem' : '35rem'}
      hideScrollbar={isTablet}
      scroll="vertical"
    >
      <LabeledInputWrapper label={t('title')}>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} width={'100%'} />
      </LabeledInputWrapper>

      <LabeledInputWrapper label={t('overview')}>
        <Input
          type="textarea"
          value={description}
          width={'100%'}
          onChange={(e) => setDescription(e.target.value)}
        />
      </LabeledInputWrapper>

      {showTitlesWithLogo !== undefined && (
        <LabeledInputWrapper direction="row" label={t('collectionTitlesWithLogo')}>
          <Checkbox checked={showTitlesWithLogo} onCheckedChange={(v) => setShowTitlesWithLogo?.(v === true)} />
        </LabeledInputWrapper>
      )}
    </FlexBox>
  );
}

export default CollectionInfoTab;
