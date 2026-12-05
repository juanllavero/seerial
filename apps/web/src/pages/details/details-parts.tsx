import { useIsMobile } from '@/shared/hooks/use-mobile';
import { Button } from '@/shared/ui/button';
import FlexBox from '@/shared/ui/flex-box';
import LazyImage from '@/shared/ui/lazy-image';
import LogoImage from '@/shared/ui/logo-image';
import { Skeleton } from '@/shared/ui/skeleton';

/** Pieces shared by the movie and series details. Without `item` they show a skeleton. */

export function DetailsPoster({ item, show }: { item?: { coverSrc: string }; show: boolean }) {
  return (
    <div className="cover-container">
      {show && (
        <FlexBox className="image-container">
          {item ? (
            <LazyImage
              url={item.coverSrc}
              width={'27dvh'}
              height={'40dvh'}
              className="rounded-sm"
            />
          ) : (
            <Skeleton style={{ height: '495px', width: '330px' }} />
          )}
        </FlexBox>
      )}
    </div>
  );
}

export function DetailsTitle({ item }: { item?: { name: string; logoSrc?: string } }) {
  if (!item) return <Skeleton style={{ width: '350px', height: '200px' }} />;
  if (item.logoSrc) return <LogoImage className="mt-5 pb-5" imageUrl={item.logoSrc} />;
  return (
    <span id="details-title" style={{ textTransform: 'uppercase' }}>
      {item.name}
    </span>
  );
}

export function DetailsScore({ score, logo, alt }: { score?: string; logo: string; alt: string }) {
  return (
    <FlexBox gap={0.5} justify="center" align="center">
      {score === undefined ? (
        <Skeleton className="h-8 w-25" />
      ) : (
        <>
          <img src={logo} className="h-8 w-8" alt={alt} />
          <span className="text-sm font-bold">{score}</span>
        </>
      )}
    </FlexBox>
  );
}

export function DetailsAction({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button variant={'ghost'} title={title} onClick={onClick}>
      {children}
    </Button>
  );
}

/** The column next to the poster */
export function DetailsColumn({ children }: { children: React.ReactNode }) {
  const isMobile = useIsMobile();
  return (
    <FlexBox
      direction="column"
      gap={1}
      width={isMobile ? '100%' : '80%'}
      padding={isMobile ? '0 2rem' : '0'}
    >
      {children}
    </FlexBox>
  );
}
