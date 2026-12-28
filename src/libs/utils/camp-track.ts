import type { TrackStats } from '@/types/index.interface';
import { parseGPXTrack } from './track-parse';
import { getTrackStatsFromTrackData } from './track-data';

/**
 * Получает рассчитанные показатели трека по его GPX-файлу.
 */
export async function getCampTrackStats(
  trackGPX: string | null
): Promise<TrackStats | null> {
  if (!trackGPX) {
    return null;
  }

  try {
    const trackData = await parseGPXTrack(trackGPX, true);

    return trackData.positions.length > 0
      ? getTrackStatsFromTrackData(trackData)
      : null;
  } catch {
    return null;
  }
}

/**
 * Переводит показатели GPX-трека в характеристики дня сбора.
 */
export function getCampDayStatsFromTrackStats(stats: TrackStats | null): {
  distance: number | null;
  ascent: number | null;
} {
  if (!stats) {
    return { distance: null, ascent: null };
  }

  return {
    distance: Math.round(stats.distanceInMeter / 100) / 10,
    ascent: stats.ascentInMeter,
  };
}
