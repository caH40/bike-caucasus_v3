/**
 * Подсказка населённого пункта для автодополнения.
 */
export type TCitySuggestion = {
  uri: string;
  locality: string;
  region?: string;
  country?: string;
  displayName: string;
};

/**
 * Структурированные данные выбранного населённого пункта.
 */
export type TCityData = {
  provider: 'yandex';
  uri: string;
  country: string;
  countryCode?: string;
  region: string;
  locality: string;
  lat: number;
  lon: number;
  street?: string;
  house?: string;
  apartment?: string;
  postalCode?: string;
};
