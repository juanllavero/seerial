import { memo } from 'react';
import { Search } from '@/features/search';
import { NavigationContainer } from '@/shared/components/navigation';
import Page from '@/shared/components/page';

function SearchPage() {
  return (
    <Page padding="2dvh 4dvh 0 4dvh">
      <NavigationContainer className="h-full w-full" customFocusKey="search-page-container">
        <Search />
      </NavigationContainer>
    </Page>
  );
}

export default memo(SearchPage);
