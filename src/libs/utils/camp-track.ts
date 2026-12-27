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
