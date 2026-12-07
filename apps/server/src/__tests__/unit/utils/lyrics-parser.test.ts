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

  it('reads the transliteration of a line-timed TTML, which is plain text without spans', () => {
    const ttml =
      '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Line"><head><metadata>' +
      '<iTunesMetadata><transliterations><transliteration xml:lang="ja-Latn">' +
      '<text for="L1">hirogaru yami no naka</text><text for="L2">aishita yue ni</text>' +
      '</transliteration></transliterations></iTunesMetadata></metadata></head><body>' +
      '<div><p begin="1.68" end="8.14" itunes:key="L1">広がる闇の中</p>' +
      '<p begin="8.14" end="13.22" itunes:key="L2">愛した故に</p></div></body></tt>';

    expect(buildLyricsFromTtml(ttml)).toEqual([
      {
        agent: 'v1',
        startTime: 1.68,
        plainText: { original: '広がる闇の中', pronunciation: 'hirogaru yami no naka' },
      },
      {
        agent: 'v1',
        startTime: 8.14,
        plainText: { original: '愛した故に', pronunciation: 'aishita yue ni' },
      },
    ]);
  });

  it('pairs the transliteration by order when its ids do not match those of the lines', () => {
    const ttml =
      '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Line"><head><metadata>' +
      '<iTunesMetadata><transliterations><transliteration xml:lang="ja-Latn">' +
      '<text for="L60991">sayonara arigatou</text><text for="L60992">kanashimi yori</text>' +
      '</transliteration></transliterations></iTunesMetadata></metadata></head><body><div>' +
      '<p begin="1.0" end="3.0" itunes:key="L1">さよなら ありがとう</p>' +
      '<p begin="3.0" end="5.0" itunes:key="L2">悲しみより</p></div></body></tt>';

    expect(buildLyricsFromTtml(ttml).map((line) => line.plainText?.pronunciation)).toEqual([
      'sayonara arigatou',
      'kanashimi yori',
    ]);
  });

  it('does not pair by order when some ids match', () => {
    const ttml =
      '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Line"><head><metadata>' +
      '<iTunesMetadata><transliterations><transliteration xml:lang="ja-Latn">' +
      '<text for="L2">kanashimi yori</text><text for="L9">sayonara</text>' +
      '</transliteration></transliterations></iTunesMetadata></metadata></head><body><div>' +
      '<p begin="1.0" end="3.0" itunes:key="L1">さよなら</p>' +
      '<p begin="3.0" end="5.0" itunes:key="L2">悲しみより</p></div></body></tt>';

    expect(buildLyricsFromTtml(ttml).map((line) => line.plainText?.pronunciation)).toEqual([
      undefined,
      'kanashimi yori',
    ]);
  });

  it('ignores the byte order mark of the translation (and of the lyrics)', () => {
    const ttml =
      '﻿<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Line"><body><div>' +
      '<p begin="1.0" end="3.0" itunes:key="L1">First</p>' +
      '<p begin="3.0" end="5.0" itunes:key="L2">Second</p></div></body></tt>';
    const translation = '﻿[00:01.00]Primera\n[00:03.00]Segunda\n';

    expect(buildLyricsFromTtml(ttml, translation).map((line) => line.translation)).toEqual([
      'Primera',
      'Segunda',
    ]);
  });

  it('ignores the byte order mark of an untimed translation', () => {
    const ttml =
      '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="None"><body>' +
      '<div><p>Uno</p><p>Dos</p></div></body></tt>';

    expect(buildLyricsFromTtml(ttml, '﻿Primera\nSegunda\n').map((line) => line.translation)).toEqual(
      ['Primera', 'Segunda'],
    );
  });

  it('keeps the lines of a synced TTML that has no itunes:key', () => {
    const ttml =
      '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Line"><body><div>' +
      '<p begin="17.190" end="20.660">We\'re rolling deep</p>' +
      '<p begin="20.660" end="25.060">Into your underground crib</p></div></body></tt>';

    expect(buildLyricsFromTtml(ttml)).toEqual([
      { agent: 'v1', startTime: 17.19, plainText: { original: "We're rolling deep" } },
      { agent: 'v1', startTime: 20.66, plainText: { original: 'Into your underground crib' } },
    ]);
  });

  it('reads offset times with a unit and clock times with hours', () => {
    const ttml =
      '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Line"><body><div>' +
      '<p begin="0.529s" end="3.225s" itunes:key="L1">First</p>' +
      '<p begin="00:00:10.938" end="00:00:14.631" itunes:key="L2">Second</p>' +
      '<p begin="1:03.272" end="1:08" itunes:key="L3">Third</p></div></body></tt>';

    const lines = buildLyricsFromTtml(ttml).filter((line) => !line.isBlank);
    expect(lines.map((line) => line.startTime)).toEqual([0.529, 10.938, 63.272]);
  });

  it('decodes the entities of the text of a synced line', () => {
    const ttml =
      '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Line"><body><div>' +
      '<p begin="1" end="2" itunes:key="L1">Rock &amp; roll &#39;n&apos; blues</p></div></body></tt>';

    expect(buildLyricsFromTtml(ttml)[0].plainText?.original).toBe("Rock & roll 'n' blues");
  });

  const wordTimedWithLineTransliteration = (pronunciation: string) =>
    '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Word"><head><metadata>' +
    '<iTunesMetadata><transliterations><transliteration xml:lang="ja-Latn">' +
    `<text for="L1">${pronunciation}</text></transliteration></transliterations>` +
    '</iTunesMetadata></metadata></head><body><div>' +
    '<p begin="1.0" end="3.0" itunes:key="L1"><span begin="1.0" end="2.0">愛の</span>' +
    '<span begin="2.0" end="3.0">ネタバレ</span></p></div></body></tt>';

  it('syncs a line-level transliteration with the words of a word-timed line', () => {
    const [line] = buildLyricsFromTtml(wordTimedWithLineTransliteration('ai no netabare'));

    expect(line.words?.original.map((word) => word.text)).toEqual(['愛の', 'ネタバレ']);
    expect(line.words?.pronunciation).toEqual([
      { text: 'ai no ', startTime: 1, endTime: 2 },
      { text: 'netabare', startTime: 2, endTime: 3 },
    ]);
    expect(line.plainText).toBeUndefined();
  });

  it('falls back to an unsynced row when the transliteration cannot be aligned', () => {
    const [line] = buildLyricsFromTtml(
      wordTimedWithLineTransliteration('zzzzzzzzzzzzzzzzzzzzzzzzzzzzzz'),
    );

    expect(line.words?.pronunciation).toBeUndefined();
    expect(line.plainText).toEqual({ pronunciation: 'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzz' });
  });

  it('shows no transliteration for a line that is the same as the original', () => {
    const ttml =
      '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Line"><head><metadata>' +
      '<iTunesMetadata><transliterations><transliteration xml:lang="ja-Latn">' +
      '<text for="L1">I wonder not yet</text><text for="L2">dono michi ni suru ka</text>' +
      '</transliteration></transliterations></iTunesMetadata></metadata></head><body><div>' +
      '<p begin="1.0" end="3.0" itunes:key="L1">I wonder not yet</p>' +
      '<p begin="3.0" end="5.0" itunes:key="L2">どの道にするか</p></div></body></tt>';

    const [english, japanese] = buildLyricsFromTtml(ttml);
    expect(english.plainText).toEqual({ original: 'I wonder not yet' });
    expect(japanese.plainText).toEqual({
      original: 'どの道にするか',
      pronunciation: 'dono michi ni suru ka',
    });
  });

  it('keeps the transliteration aligned when a syllable has an empty self-closing span', () => {
    const ttml =
      '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Word"><head><metadata>' +
      '<iTunesMetadata><transliterations><transliteration xml:lang="ja-Latn"><text for="L1">' +
      '<span begin="1.0" end="2.0" xmlns="http://www.w3.org/ns/ttml">nai</span>' +
      '<span begin="2.0" end="3.0" xmlns="http://www.w3.org/ns/ttml"/> ' +
      '<span begin="3.0" end="4.0" xmlns="http://www.w3.org/ns/ttml">shita</span>' +
      '</text></transliteration></transliterations></iTunesMetadata></metadata></head><body><div>' +
      '<p begin="1.0" end="4.0" itunes:key="L1"><span begin="1.0" end="2.0">泣い</span>' +
      '<span begin="2.0" end="3.0">た</span><span begin="3.0" end="4.0">した</span></p>' +
      '</div></body></tt>';

    const [line] = buildLyricsFromTtml(ttml);
    expect(line.words?.original.map((word) => word.text)).toEqual(['泣い', 'た', 'した']);
    expect(line.words?.pronunciation).toEqual([
      { text: 'nai', startTime: 1, endTime: 2 },
      { text: 'shita', startTime: 3, endTime: 4 },
    ]);
  });

  it('decodes the entities inside the timed words', () => {
    const ttml =
      '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Word"><body><div>' +
      '<p begin="1.0" end="3.0" itunes:key="L1"><span begin="1.0" end="2.0">me</span> ' +
      '<span begin="2.0" end="3.0">&amp;</span></p></div></body></tt>';

    const [line] = buildLyricsFromTtml(ttml);
    expect(line.words?.original.map((word) => word.text.trim())).toEqual(['me', '&']);
  });

  it('attaches an untimed translation to the lines of an unsynced TTML', () => {
    const ttml =
      '<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="None"><body>' +
      '<div><p>柔らかい線は贈り物</p><p>觸れるものがこの手の中で</p></div></body></tt>';
    const translation = 'Las líneas suaves son un regalo\nlo que se toca aquí, en estas manos\n';

    expect(buildLyricsFromTtml(ttml, translation).map((line) => line.translation)).toEqual([
      'Las líneas suaves son un regalo',
      'lo que se toca aquí, en estas manos',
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
