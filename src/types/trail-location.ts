import type { TCityData } from './city';

/**
 * Координата выбранной на карте точки.
 */
export type TGeoPoint = {
  lat: number;
  lon: number;
};

/**
 * Структурированные данные места маршрута.
 */
export type TTrailLocationData = {
  city?: TCityData | null;
  point?: TGeoPoint | null;
};
