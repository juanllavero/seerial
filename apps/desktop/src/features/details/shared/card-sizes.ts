/** Widths of the cards of a collection, in dvh. The focused poster or cover is much bigger. */
export interface CardSize {
  width: number;
  selectedWidth: number;
  /** Width / height of the picture. */
  ratio: number;
  /** Height of its list, when it is more than that of the focused card: the cards go at the bottom. */
  listHeight?: number;
}

export const POSTER_SIZE: CardSize = { width: 21, selectedWidth: 28, ratio: 2 / 3 };
/** In a list as tall as the one of the posters: the bottom of the cards is at the same level. */
export const COVER_SIZE: CardSize = {
  width: 24,
  selectedWidth: 33,
  ratio: 1,
  listHeight: POSTER_SIZE.selectedWidth / POSTER_SIZE.ratio,
};
export const VIDEO_SIZE: CardSize = { width: 37, selectedWidth: 37, ratio: 16 / 9 };
/** Smaller: two of these lists fit on the screen. */
export const VIDEO_ROW_SIZE: CardSize = { width: 30, selectedWidth: 30, ratio: 16 / 9 };

export const cardWidth = (size: CardSize, isSelected: boolean) =>
  `${isSelected ? size.selectedWidth : size.width}dvh`;

/** ContentCard keeps a tenth of its height for the texts: without them the picture takes it too. */
export const contentCardRatio = (size: CardSize) => `${size.ratio / 0.9}`;
