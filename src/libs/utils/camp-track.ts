import type { TCampProgramDay } from '@/types/camp';
import type { TCampProgramDaySummary } from '@/types/camp-view';
import type { TrackStats } from '@/types/index.interface';
import { toCampProgramDaySummary } from './camps';
import { parseGPXTrack } from './track-parse';
import { getTrackStatsFromTrackData } from './track-data';

/**
 * Получает рассчитанные показатели заезда по его GPX-файлу.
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
 * Переводит показатели GPX-заезда в характеристики дня сбора.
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

/**
 * Готовит сводку дня для списка программы, подставляя характеристики заездов,
 * если они ещё не были сохранены.
 */
export async function toCampProgramDaySummaryWithStats(
  day: TCampProgramDay
): Promise<TCampProgramDaySummary> {
  const summary = toCampProgramDaySummary(day);
  const tracks = await Promise.all(
    summary.tracks.map(async (track, index) => {
      if (track.distance !== null && track.ascent !== null) {
        return track;
      }

      const stats = getCampDayStatsFromTrackStats(
        await getCampTrackStats(day.tracks[index]?.trackGPX ?? null)
      );

      return {
        ...track,
        distance: track.distance ?? stats.distance,
        ascent: track.ascent ?? stats.ascent,
      };
    })
  );

  return { ...summary, tracks };
}
