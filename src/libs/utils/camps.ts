import { formatDateInterval } from './calendar';
import type { TCampPlaceData, TCampProgramDay } from '@/types/camp';
import type {
  TCampProgramDayImage,
  TCampProgramDaySummary,
  TCampProgramDayView,
  TCampTrackView,
} from '@/types/camp-view';

/**
 * Возвращает единственный город дня, поддерживая старый формат массива городов.
 */
export function getCampDayCityInfo<T>(cityInfo: T | T[] | null | undefined): T | null {
  if (Array.isArray(cityInfo)) {
    return cityInfo[0] ?? null;
  }

  return cityInfo ?? null;
}

function formatCampDayDate(date: Date): string {
  return formatDateInterval({ startDate: date, endDate: date });
}

/**
 * Возвращает подпись места сбора с учётом выбранной точности.
 */
export function getCampPlaceLabel(
  data: TCampPlaceData | null | undefined,
  fallback: string | null = null
): string | null {
  if (!data?.city) {
    return fallback;
  }

  switch (data.precision) {
    case 'country':
      return data.city.country || fallback;
    case 'region':
      return data.city.region || fallback;
    case 'point':
    case 'city':
      return data.city.locality || fallback;
    default:
      return data.city.locality || fallback;
  }
}

/**
 * Возвращает изображения дня: все фото заездов, затем fallback на город.
 */
export function getCampDayImageSlides(
  day: TCampProgramDay
): TCampProgramDayImage[] {
  const trackImages = (day.tracks ?? []).flatMap((track) =>
    (track.images ?? [])
      .filter(Boolean)
      .map((url) => ({ url, trackTitle: track.title }))
  );

  if (trackImages.length > 0) {
    return trackImages;
  }

  const city = getCampDayCityInfo(day.cityInfo);

  if (!city) {
    return [];
  }

  if (city.photoUrl) {
    return [{ url: city.photoUrl, trackTitle: null }];
  }

  const attractionImage = city.attractions.find((attraction) =>
    Boolean(attraction.imageUrl)
  )?.imageUrl;

  return attractionImage ? [{ url: attractionImage, trackTitle: null }] : [];
}

/**
 * Возвращает основное изображение дня.
 */
export function getCampDayImageUrl(day: TCampProgramDay): string | null {
  return getCampDayImageSlides(day)[0]?.url ?? null;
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
    cityName: getCampDayCityInfo(day.cityInfo)?.name ?? null,
    images: getCampDayImageSlides(day),
    tracks: day.tracks.map((track) => ({
      title: track.title,
      distance: track.distance ?? null,
      ascent: track.ascent ?? null,
    })),
  };
}

/**
 * Преобразует день программы в сериализуемые данные для UI.
 */
export function toCampProgramDayView(day: TCampProgramDay): TCampProgramDayView {
  const tracks: TCampTrackView[] = day.tracks.map((track) => ({
    _id: track._id.toString(),
    title: track.title,
    description: track.description,
    trackGPX: track.trackGPX,
  }));

  return {
    ...toCampProgramDaySummary(day),
    description: day.description,
    culturalProgram: day.culturalProgram ?? '',
    tracks,
    cityInfo: getCampDayCityInfo(day.cityInfo),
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
