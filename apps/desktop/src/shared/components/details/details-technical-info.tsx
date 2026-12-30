import { Subtitles, Volume2 } from 'lucide-react';
import { Card } from '@/shared/components/ui/card';
import FlexBox from '@/shared/components/ui/flex-box';
import Tertiary from '../text/tertiary';

interface DetailsTechnicalInfoProps {
  videoInfo?: string;
  audioInfo?: string;
  subtitleInfo?: string;
}

function DetailsTechnicalInfo({ videoInfo, audioInfo, subtitleInfo }: DetailsTechnicalInfoProps) {
  if (!videoInfo && !audioInfo && !subtitleInfo) {
    return null;
  }

  return (
    <FlexBox direction="column" align="end" gap={0.2}>
      {audioInfo && (
        <Card className="px-3 border-none outline-none shadow-none flex items-center gap-3 bg-transparent">
          <Volume2 size={'1.8vh'} color="#a6a09b" />
          <Tertiary className="text-stone-400! text-[1.5vh]!">{audioInfo}</Tertiary>
        </Card>
      )}
      {subtitleInfo && (
        <Card className="px-3 border-none outline-none shadow-none flex items-center gap-3 bg-transparent">
          <Subtitles size={'1.8vh'} color="#a6a09b" />
          <Tertiary className="text-stone-400! text-[1.5vh]!">{subtitleInfo}</Tertiary>
        </Card>
      )}
    </FlexBox>
  );
}

export default DetailsTechnicalInfo;
