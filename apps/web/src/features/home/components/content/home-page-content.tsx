import type { Library } from '@seerial/domain';
import FlexBox from '@/shared/ui/flex-box';
import LibraryRow from './library-row';

/** One row per library, in the order set in the sidebar */
function HomePageContent({ libraries }: { libraries: Library[] }) {
  return (
    <FlexBox
      direction="column"
      gap={1}
      padding="2rem 2rem 10rem 2rem"
      scroll="vertical"
      height="100%"
    >
      {libraries.map((library) => (
        <LibraryRow key={library.id} library={library} />
      ))}
    </FlexBox>
  );
}

export default HomePageContent;
