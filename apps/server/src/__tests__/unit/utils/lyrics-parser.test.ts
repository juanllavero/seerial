/**
 * @jest-environment node
 */
import { buildLyricsFromTtml } from '@/utils/lyricsParser';

describe('lyrics parser', () => {
  it('keeps the lines of a TTML without timing as unsynced plain text', () => {
    const ttml =
      '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="None"><body>' +
      "<div><p>You always hurt the one you love</p><p>The one you shouldn't hurt at all</p></div>" +
      '<div><p>Rock &amp; roll</p></div></body></tt>';

    expect(buildLyricsFromTtml(ttml)).toEqual([
      { agent: 'v1', startTime: 0, plainText: { original: 'You always hurt the one you love' } },
      { agent: 'v1', startTime: 0, plainText: { original: "The one you shouldn't hurt at all" } },
      { agent: 'v1', startTime: 0, plainText: { original: 'Rock & roll' } },
    ]);
  });

  it('reads a TTML saved with the escaped quotes of a JSON string', () => {
    const ttml =
      '<tt xmlns=\\"http://www.w3.org/ns/ttml\\" itunes:timing=\\"Line\\"><body>' +
      '<div><p begin=\\"1.5\\" end=\\"3\\" itunes:key=\\"L1\\">First line</p></div></body></tt>';

    expect(buildLyricsFromTtml(ttml)).toEqual([
      { agent: 'v1', startTime: 1.5, plainText: { original: 'First line' } },
    ]);
  });
});
