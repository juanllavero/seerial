import { Stack } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SegmentedControl } from '@/shared/components/segmented-control';
import { kv } from '@/shared/storage/kv';
import { CatalogResults } from './catalog-results';
import { LibraryResults } from './library-results';

type Scope = 'catalog' | 'library';
const SCOPE_KEY = 'seerial.search.scope';

const SCOPES: { value: Scope; label: string }[] = [
  { value: 'catalog', label: 'Catálogo' },
  { value: 'library', label: 'Tu biblioteca' },
];

/** Search tab: the public catalog or the user library, like "Apple Music | Your Library" */
export default function SearchScreen() {
  const [text, setText] = useState('');
  const [scope, setScope] = useState<Scope>(
    () => (kv.getString(SCOPE_KEY) as Scope | null) ?? 'catalog',
  );
  const query = useDeferredValue(text.trim());

  const changeScope = (value: Scope) => {
    setScope(value);
    kv.setString(SCOPE_KEY, value);
  };

  return (
    <>
      <Stack.SearchBar
        placeholder={scope === 'catalog' ? 'Canciones, artistas, álbumes…' : 'Tu biblioteca'}
        onChangeText={(event) => setText(event.nativeEvent.text)}
        autoCapitalize="none"
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <View style={styles.segments}>
          <SegmentedControl options={SCOPES} value={scope} onChange={changeScope} />
        </View>
        {scope === 'catalog' ? <CatalogResults query={query} /> : <LibraryResults query={query} />}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 140,
  },
  segments: {
    paddingTop: 8,
  },
});
