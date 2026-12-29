'use server';

import { interpolatePoints } from '@/libs/utils/interpolatePoints';
import { parseGPX } from '@/libs/utils/parse-gpx';
import type { GPX } from '@/types/index.interface';

/**
 * Серверный экшен получения GPX с опциональной интерполяцией точек.
 * @param url - Ссылка на GPX файл.
 * @param isDetailed - true = добавляем дополнительные точки.
 */
export async function getGPSData(url: string, isDetailed?: boolean): Promise<GPX> {
  const data = await parseGPX(url);

  if (!isDetailed) {
    return data;
  }

  const originalTrack = data.gpx.trk[0];
  const originalSegment = originalTrack.trkseg[0];
  const originalPoints = originalSegment.trkpt;

  const detailedPoints = interpolatePoints(originalPoints);

  const detailedTrack = {
    ...originalTrack,
    trkseg: [{ trkpt: detailedPoints }],
  };

  return {
    ...data,
    gpx: {
      ...data.gpx,
      trk: [{ ...detailedTrack }],
    },
  };
}

/**
 * Возвращает только метаданные GPX по ссылке.
 */
export async function getGPXMetadata(url: string) {
  const data = await parseGPX(url);
  const metadata = data.gpx.metadata?.[0];
  const track = data.gpx.trk?.[0];
  const timeText = metadata?.time?.[0];
  const parsedTime = timeText ? new Date(timeText) : null;
  const link = metadata?.link?.[0];
  const href = link?.$?.href?.trim() || null;
  const linkText = link?.text?.[0]?.trim() || href;

  return {
    name: metadata?.name?.[0]?.trim() || track?.name?.[0]?.trim() || null,
    time:
      parsedTime && !Number.isNaN(parsedTime.getTime())
        ? parsedTime.toISOString()
        : null,
    link: href
      ? {
          href,
          text: linkText || href,
        }
      : null,
  };
}
