import { SeasonModel } from '@/api/v1/seasons/infrastructure/persistence/models/SeasonModel';
import { SeriesModel } from '@/api/v1/series/infrastructure/persistence/models/SeriesModel';
import { VideoModel } from '@/api/v1/videos/infrastructure/persistence/models/VideoModel';

/**
 * Points to the new folder every path stored for a series: its folder, its local images and its
 * videos. Ids don't change, so collections, lists, watch progress and edits are kept.
 */
export async function moveSeriesFolder(seriesId: string, from: string, to: string): Promise<void> {
  const move = <T>(value: T): T => {
    if (Array.isArray(value)) return value.map(move) as T;
    if (typeof value !== 'string') return value;
    const inside = value.startsWith(`${from}\\`) || value.startsWith(`${from}/`);
    return (value === from || inside ? `${to}${value.slice(from.length)}` : value) as T;
  };

  const moveFields = <T extends object>(model: T, fields: (keyof T)[]) => {
    for (const field of fields) model[field] = move(model[field]);
    return model;
  };

  const series = await SeriesModel.findOne({ where: { id: seriesId } });
  if (!series) return;

  const videos = await VideoModel.createQueryBuilder('v')
    .innerJoin('v.episode', 'e')
    .innerJoin('e.season', 's')
    .where('s.seriesId = :seriesId', { seriesId })
    .getMany();
  for (const video of videos) {
    await moveFields(video, ['fileSrc', 'imgSrc', 'imgUrls']).save();
  }

  for (const season of await SeasonModel.find({ where: { seriesId } })) {
    await moveFields(season, ['backgroundSrc', 'backgroundsUrls']).save();
  }

  // The last one: an interrupted move is still detected by the folder of the series
  await moveFields(series, ['folder', 'coverSrc', 'coversUrls', 'logoSrc', 'logosUrls']).save();
}
