import { mergeFileTags } from '@/api/v1/songs/application/services/fileTags';

interface Tags {
  title: string;
  artists: string[];
  trackNumber: number;
  baseline?: boolean;
}

const old: Tags = { title: 'Old', artists: ['A'], trackNumber: 1 };
const read: Tags = { title: 'New', artists: ['A', 'B'], trackNumber: 1 };
const changed = { fileChanged: true };
const unchanged = { fileChanged: false };

describe('mergeFileTags', () => {
  it('follows the tags that changed', () => {
    expect(mergeFileTags(old, old, read, changed)).toEqual({
      patch: { title: 'New', artists: ['A', 'B'] },
      remember: read,
    });
  });

  it('keeps a field edited by the user', () => {
    const current = { ...old, title: 'My title' };
    expect(mergeFileTags(current, old, read, changed).patch).toEqual({ artists: ['A', 'B'] });
  });

  it('keeps an edited field also when asked to read the tags again', () => {
    const current = { ...old, title: 'My title' };
    expect(mergeFileTags(current, old, read, { fileChanged: false, force: true }).patch).toEqual({
      artists: ['A', 'B'],
    });
  });

  it('does nothing when the tags are the same', () => {
    expect(mergeFileTags(old, old, old, changed)).toEqual({ patch: {}, remember: null });
  });

  it('only remembers the tags of a song scanned before they were stored', () => {
    expect(mergeFileTags(old, null, read, unchanged)).toEqual({
      patch: {},
      remember: { ...read, baseline: true },
    });
  });

  it('takes the tags of a replaced file when the previous ones are unknown', () => {
    expect(mergeFileTags(old, null, read, changed)).toEqual({
      patch: { title: 'New', artists: ['A', 'B'] },
      remember: read,
    });
  });

  it('takes the tags when asked to, if the remembered ones were only a baseline', () => {
    const baseline = { ...read, baseline: true };
    expect(mergeFileTags(old, baseline, read, unchanged)).toEqual({ patch: {}, remember: null });
    expect(mergeFileTags(old, baseline, read, { fileChanged: false, force: true })).toEqual({
      patch: { title: 'New', artists: ['A', 'B'] },
      remember: read,
    });
  });

  it('does not empty a field because the new file has no tag for it', () => {
    const bare: Tags = { title: 'New', artists: [], trackNumber: 0 };
    expect(mergeFileTags(old, null, bare, changed).patch).toEqual({ title: 'New' });
  });
});
