import FlexBox from '@/shared/components/ui/flex-box';
import DetailsActionButtons from './details-action-buttons';
import DetailsTechnicalInfo from './details-technical-info';

type DetailsActionRowProps = React.ComponentProps<typeof DetailsActionButtons> &
  React.ComponentProps<typeof DetailsTechnicalInfo>;

/** The action buttons, and the tracks that will play at the other end. */
function DetailsActionRow({
  videoInfo,
  audioInfo,
  subtitleInfo,
  ...buttonProps
}: DetailsActionRowProps) {
  return (
    <FlexBox
      className="flex-row"
      width={'100%'}
      justify="space-between"
      align="center"
      css={{ gap: 10 }}
    >
      <DetailsActionButtons {...buttonProps} />
      <DetailsTechnicalInfo
        videoInfo={videoInfo}
        audioInfo={audioInfo}
        subtitleInfo={subtitleInfo}
      />
    </FlexBox>
  );
}

export default DetailsActionRow;
