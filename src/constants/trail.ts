import IconBikeDH from '@/components/Icons/IconBikeDH';
import IconBikeGravel from '@/components/Icons/IconBikeGravel';
import IconBikeMTB from '@/components/Icons/IconBikeMTB';
import IconBikeRoad from '@/components/Icons/IconBikeRoad';
import { TOptions, TOptionsMap } from '@/types/index.interface';
import type { TGeoPoint } from '@/types/trail-location';

// Регион по которому проходит маршрут.
export const regions: TOptions[] = [
  { id: 0, translation: 'Ставропольский край', name: 'stavropolKrai' },
  { id: 1, translation: 'Карачаево-Черкесия', name: 'karachayCherkessia' },
  { id: 3, translation: 'Кабардино-Балкария', name: 'kabardinoBalkaria' },
  { id: 5, translation: 'Северная Осетия', name: 'northOssetia' },
  { id: 6, translation: 'Южная Осетия', name: 'southOssetia' },
  { id: 7, translation: 'Республика Дагестан', name: 'republicOfDagestan' },
  { id: 8, translation: 'Чеченская Республика', name: 'chechenRepublic' },
  { id: 9, translation: 'Краснодарский край', name: 'krasnodarKrai' },
  { id: 10, translation: 'Республика Адыгея', name: 'republicOfAdygea' },
  { id: 11, translation: 'Республика Ингушетия', name: 'republicOfIngushetia' },
  { id: 12, translation: 'Абхазия', name: 'republicOfAbkhazia' },
];

/**
 * Центры регионов для начального отображения карты маршрута.
 */
export const trailRegionCenters: Record<string, TGeoPoint> = {
  stavropolKrai: { lat: 45.04, lon: 41.97 },
  karachayCherkessia: { lat: 43.75, lon: 41.72 },
  kabardinoBalkaria: { lat: 43.48, lon: 43.61 },
  northOssetia: { lat: 43.02, lon: 44.68 },
  southOssetia: { lat: 42.34, lon: 43.97 },
  republicOfDagestan: { lat: 42.98, lon: 47.5 },
  chechenRepublic: { lat: 43.32, lon: 45.7 },
  krasnodarKrai: { lat: 45.04, lon: 38.98 },
  republicOfAdygea: { lat: 44.61, lon: 40.1 },
  republicOfIngushetia: { lat: 43.17, lon: 44.82 },
  republicOfAbkhazia: { lat: 43.0, lon: 41.02 },
};

export const defaultTrailMapCenter: TGeoPoint = { lat: 43.5, lon: 43.5 };

// Уровни сложности маршрута.
export const difficultyLevel: TOptions[] = [
  { id: 0, translation: 'Лёгкий', name: 'easy' },
  { id: 1, translation: 'Средний', name: 'medium' },
  { id: 3, translation: 'Сложный', name: 'hard' },
  { id: 4, translation: 'Невыполнимый', name: 'impossible' },
];

const bikeTypeOptions = [
  { id: 0, translation: 'Шоссейный', name: 'road', icon: IconBikeRoad },
  { id: 1, translation: 'Горный', name: 'mtb', icon: IconBikeMTB },
  { id: 3, translation: 'Грэвел', name: 'gravel', icon: IconBikeGravel },
  { id: 4, translation: 'Скоростной спуск', name: 'dh', icon: IconBikeDH },
  { id: 5, translation: 'TimeTrial', name: 'tt', icon: IconBikeRoad },
] as const;

export type TBikeType = (typeof bikeTypeOptions)[number]['name'];

// Типы велосипедов.
export const bikeTypes: TOptions<TBikeType>[] = [...bikeTypeOptions];

/**
 * Типы велосипедов.
 */
export const bikeTypesMap: TOptionsMap = new Map([
  ['road', { translation: 'Шоссейный', icon: IconBikeRoad }],
  ['mtb', { translation: 'Горный', icon: IconBikeMTB }],
  ['gravel', { translation: 'Грэвел', icon: IconBikeGravel }],
  ['dh', { translation: 'Скоростной спуск', icon: IconBikeDH }],
  ['tt', { translation: 'TimeTrial', icon: IconBikeRoad }],
]);

// Уровни сложности маршрута.
export const sortCategories: TOptions[] = [
  { id: 0, translation: 'Набор высоты', name: 'ascent' },
  { id: 1, translation: 'Дистанция', name: 'distance' },
  // { id: 2, translation: 'Сложность', name: 'difficultyLevel' },
];
