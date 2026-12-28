import { formatDateInterval } from './calendar';
import type { TCampProgramDay } from '@/types/camp';
import type {
  TCampProgramDaySummary,
  TCampProgramDayView,
  TCampTrackView,
} from '@/types/camp-view';

function formatCampDayDate(date: Date): string {
  return formatDateInterval({ startDate: date, endDate: date });
}

export type TCampDayState = 'upcoming' | 'today' | 'completed';

function getLocalDayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * Определяет состояние дня программы относительно текущей даты.
 */
export function getCampDayState(dateISO: string, now: Date): TCampDayState {
  const dayStart = getLocalDayStart(new Date(dateISO));
  const todayStart = getLocalDayStart(now);

  if (dayStart < todayStart) {
    return 'completed';
  }
  if (dayStart === todayStart) {
    return 'today';
  }
  return 'upcoming';
}

/**
 * Сортирует дни программы: сегодняшний наверх, завершённые вниз.
 */
export function orderCampProgramDays<T extends { dateISO: string; dayNumber: number }>(
  days: T[],
  now: Date | null
): T[] {
  const sorted = [...days].sort((first, second) => first.dayNumber - second.dayNumber);

  if (!now) {
    return sorted;
  }

  const priority: Record<TCampDayState, number> = {
    today: 0,
    upcoming: 1,
    completed: 2,
  };

  return sorted.sort(
    (first, second) =>
      priority[getCampDayState(first.dateISO, now)] -
        priority[getCampDayState(second.dateISO, now)] ||
      first.dayNumber - second.dayNumber
  );
}

/**
 * Преобразует день программы в краткие данные для списка дней.
 */
export function toCampProgramDaySummary(
  day: TCampProgramDay
): TCampProgramDaySummary {
  return {
    dayNumber: day.dayNumber,
    dateISO: day.date.toISOString(),
    dateLabel: formatCampDayDate(day.date),
    title: day.title,
    cityName: day.cityInfo.map((city) => city.name).join(', ') || null,
    distance: day.distance,
    ascent: day.ascent,
  };
}

/**
 * Преобразует день программы в сериализуемые данные для UI.
 */
export function toCampProgramDayView(day: TCampProgramDay): TCampProgramDayView {
  const tracks: TCampTrackView[] =
    day.tracks.length > 0
      ? day.tracks.map((track) => ({
          _id: track._id.toString(),
          title: track.title,
          description: track.description,
          trackGPX: track.trackGPX,
        }))
      : day.trackGPX
        ? [
            {
              _id: `legacy-day-${day.dayNumber}`,
              title: 'Основной трек',
              description: '',
              trackGPX: day.trackGPX,
            },
          ]
        : [];

  return {
    ...toCampProgramDaySummary(day),
    description: day.description,
    culturalProgram: day.culturalProgram ?? '',
    tracks,
    cityInfo: day.cityInfo,
    overnight: day.overnight
      ? {
          description: day.overnight.description,
          options: day.overnight.options.map((option) => ({
            ...option,
            _id: option._id.toString(),
          })),
        }
      : null,
  };
}
