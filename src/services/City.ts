import type { TCityData, TCitySuggestion } from '@/types/city';
import type { TGeoPoint, TTrailLocationData } from '@/types/trail-location';
import { ErrorCustom } from './Error';

const SUGGEST_URL = 'https://suggest-maps.yandex.ru/v1/suggest';
const GEOCODER_URL = 'https://geocode-maps.yandex.ru/v1';
const REQUEST_TIMEOUT_MS = 5000;
const SUGGEST_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const RESOLVE_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 100;
const COUNTRIES = 'ru,ge,ab,os';
const DEFAULT_YANDEX_REFERER = 'https://bike-caucasus.ru/';

type TYandexAddressComponent = {
  kind?: string | string[];
  name?: string;
};

type TYandexSuggestItem = {
  title?: { text?: string };
  subtitle?: { text?: string };
  address?: {
    formatted_address?: string;
    component?: TYandexAddressComponent[];
  };
  uri?: string;
};

type TYandexSuggestResponse = {
  results?: TYandexSuggestItem[];
  message?: string;
};

type TYandexGeocoderAddress = {
  country_code?: string;
  formatted?: string;
  Components?: TYandexAddressComponent[];
};

type TYandexGeocoderMetaData = {
  kind?: string;
  text?: string;
  Address?: TYandexGeocoderAddress;
  AddressDetails?: {
    Country?: {
      CountryName?: string;
      CountryNameCode?: string;
      AdministrativeArea?: {
        AdministrativeAreaName?: string;
        Locality?: { LocalityName?: string };
      };
    };
  };
};

type TYandexGeoObject = {
  uri?: string;
  name?: string;
  Point?: { pos?: string };
  metaDataProperty?: {
    GeocoderMetaData?: TYandexGeocoderMetaData;
  };
};

type TYandexGeocoderResponse = {
  response?: {
    GeoObjectCollection?: {
      featureMember?: Array<{ GeoObject?: TYandexGeoObject }>;
    };
  };
  message?: string;
};

type TCacheEntry<T> = {
  value: T;
  expiresAt: number;
};

type TRateLimitState = {
  count: number;
  resetAt: number;
};

function normalizeQuery(query: string): string {
  return query
    .trim()
    .toLocaleLowerCase('ru-RU')
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ');
}

function getYandexReferer(): string {
  const configuredUrl =
    process.env.YANDEX_API_REFERER ||
    process.env.NEXT_PUBLIC_SERVER_FRONT ||
    DEFAULT_YANDEX_REFERER;

  try {
    const url = new URL(configuredUrl);
    return `${url.protocol}//${url.host}/`;
  } catch {
    return DEFAULT_YANDEX_REFERER;
  }
}

function getComponentKinds(component: TYandexAddressComponent): string[] {
  if (Array.isArray(component.kind)) {
    return component.kind.map((kind) => kind.toUpperCase());
  }

  return typeof component.kind === 'string' ? [component.kind.toUpperCase()] : [];
}

function getComponentName(
  components: TYandexAddressComponent[],
  kind: string,
  pickLast = false
): string | undefined {
  const targetKind = kind.toUpperCase();
  const targetComponent = components
    .filter((component) => getComponentKinds(component).includes(targetKind))
    .at(pickLast ? -1 : 0);

  return targetComponent?.name?.trim() || undefined;
}

function getCachedValue<T>(cache: Map<string, TCacheEntry<T>>, key: string): T | undefined {
  const cached = cache.get(key);
  if (!cached) {
    return undefined;
  }

  if (cached.expiresAt <= Date.now()) {
    cache.delete(key);
    return undefined;
  }

  return cached.value;
}

function setCachedValue<T>(
  cache: Map<string, TCacheEntry<T>>,
  key: string,
  value: T,
  ttlMs: number
): void {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) {
      cache.delete(oldestKey);
    }
  }

  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidLimitedString(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;
}

function normalizeCityData(value: unknown): TCityData {
  if (
    !isRecord(value) ||
    value.provider !== 'yandex' ||
    !isValidLimitedString(value.uri, 4096) ||
    !value.uri.startsWith('ymapsbm1://geo?') ||
    !isValidLimitedString(value.country, 150) ||
    !isValidLimitedString(value.region, 250) ||
    !isValidLimitedString(value.locality, 250) ||
    typeof value.lat !== 'number' ||
    typeof value.lon !== 'number' ||
    !Number.isFinite(value.lat) ||
    !Number.isFinite(value.lon) ||
    value.lat < -90 ||
    value.lat > 90 ||
    value.lon < -180 ||
    value.lon > 180
  ) {
    throw new ErrorCustom('Некорректные данные города', 400);
  }

  const countryCode =
    typeof value.countryCode === 'string' && value.countryCode.trim().length <= 8
      ? value.countryCode.trim()
      : undefined;

  const city: TCityData = {
    provider: 'yandex',
    uri: value.uri.trim(),
    country: value.country.trim(),
    region: value.region.trim(),
    locality: value.locality.trim(),
    lat: value.lat,
    lon: value.lon,
  };

  if (countryCode) {
    city.countryCode = countryCode;
  }

  const optionalFields = ['street', 'house', 'apartment', 'postalCode'] as const;
  for (const field of optionalFields) {
    const fieldValue = value[field];
    if (fieldValue !== undefined) {
      if (!isValidLimitedString(fieldValue, 250)) {
        throw new ErrorCustom('Некорректные данные города', 400);
      }
      city[field] = fieldValue.trim();
    }
  }

  return city;
}

/**
 * Проверяет и нормализует данные выбранного города перед сохранением профиля.
 */
export function parseCityData(raw: unknown): TCityData | undefined {
  if (raw === undefined || raw === null || raw === '') {
    return undefined;
  }

  if (typeof raw === 'string') {
    if (raw.length > 8000) {
      throw new ErrorCustom('Некорректные данные города', 400);
    }

    try {
      return normalizeCityData(JSON.parse(raw));
    } catch (error) {
      if (error instanceof ErrorCustom) {
        throw error;
      }
      throw new ErrorCustom('Некорректные данные города', 400);
    }
  }

  return normalizeCityData(raw);
}

function normalizeGeoPoint(value: unknown): TGeoPoint {
  if (
    !isRecord(value) ||
    typeof value.lat !== 'number' ||
    typeof value.lon !== 'number' ||
    !Number.isFinite(value.lat) ||
    !Number.isFinite(value.lon) ||
    value.lat < -90 ||
    value.lat > 90 ||
    value.lon < -180 ||
    value.lon > 180
  ) {
    throw new ErrorCustom('Некорректные координаты точки', 400);
  }

  return { lat: value.lat, lon: value.lon };
}

function parseGeocoderCity(
  geoObject: TYandexGeoObject | undefined,
  fallbackUri?: string
): TCityData {
  const meta = geoObject?.metaDataProperty?.GeocoderMetaData;

  if (!geoObject || !meta) {
    throw new ErrorCustom('Город не найден', 404);
  }

  if (meta.kind?.toLowerCase() !== 'locality') {
    throw new ErrorCustom('Выбранный объект не является населённым пунктом', 400);
  }

  const coordinates = geoObject.Point?.pos?.trim().split(/\s+/).map(Number);
  if (
    !coordinates ||
    coordinates.length !== 2 ||
    !Number.isFinite(coordinates[0]) ||
    !Number.isFinite(coordinates[1])
  ) {
    throw new ErrorCustom('Не удалось определить координаты города', 502);
  }

  const [lon, lat] = coordinates;
  const components = meta.Address?.Components ?? [];
  const locality =
    getComponentName(components, 'LOCALITY', true) ||
    geoObject.name?.trim() ||
    meta.AddressDetails?.Country?.AdministrativeArea?.Locality?.LocalityName?.trim();
  const country =
    getComponentName(components, 'COUNTRY') ||
    meta.AddressDetails?.Country?.CountryName?.trim();
  const region =
    getComponentName(components, 'PROVINCE', true) ||
    getComponentName(components, 'AREA', true) ||
    meta.AddressDetails?.Country?.AdministrativeArea?.AdministrativeAreaName?.trim() ||
    country;
  const uri = geoObject.uri?.trim() || fallbackUri;

  if (!locality || !country || !region || !uri || !uri.startsWith('ymapsbm1://geo?')) {
    throw new ErrorCustom('Не удалось определить регион города', 502);
  }

  const countryCode = (
    meta.Address?.country_code ||
    meta.AddressDetails?.Country?.CountryNameCode ||
    ''
  ).trim();

  return {
    provider: 'yandex',
    uri,
    country,
    ...(countryCode ? { countryCode } : {}),
    region,
    locality,
    lat,
    lon,
  };
}

/**
 * Проверяет данные города и выбранной на карте точки для места маршрута.
 */
export function parseTrailLocationData(
  raw: unknown
): TTrailLocationData | null | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (raw === null || raw === '') {
    return null;
  }

  let value: unknown = raw;
  if (typeof raw === 'string') {
    if (raw.length > 12000) {
      throw new ErrorCustom('Некорректные данные места маршрута', 400);
    }

    try {
      value = JSON.parse(raw);
    } catch {
      throw new ErrorCustom('Некорректные данные места маршрута', 400);
    }
  }

  if (value === null) {
    return null;
  }
  if (!isRecord(value)) {
    throw new ErrorCustom('Некорректные данные места маршрута', 400);
  }

  const city = value.city == null ? null : normalizeCityData(value.city);
  const point = value.point == null ? null : normalizeGeoPoint(value.point);

  // Точка без определённого города не является сохранённым местом маршрута.
  return city ? { city, point } : null;
}

/**
 * Работает с подсказками и координатами населённых пунктов через Yandex API.
 */
export class CityService {
  private readonly suggestCache = new Map<string, TCacheEntry<TCitySuggestion[]>>();
  private readonly resolveCache = new Map<string, TCacheEntry<TCityData>>();
  private readonly suggestRequests = new Map<string, Promise<TCitySuggestion[]>>();
  private readonly resolveRequests = new Map<string, Promise<TCityData>>();
  private readonly rateLimits = new Map<string, TRateLimitState>();

  /**
   * Ограничивает частоту запросов одного пользователя к API.
   */
  checkRateLimit(userId: string): void {
    const now = Date.now();
    const current = this.rateLimits.get(userId);

    if (!current || current.resetAt <= now) {
      this.rateLimits.set(userId, {
        count: 1,
        resetAt: now + RATE_LIMIT_WINDOW_MS,
      });
      return;
    }

    if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
      throw new ErrorCustom('Слишком много запросов. Попробуйте через минуту.', 429);
    }

    current.count += 1;

    if (this.rateLimits.size > 1000) {
      for (const [key, state] of this.rateLimits) {
        if (state.resetAt <= now) {
          this.rateLimits.delete(key);
        }
      }
    }
  }

  /**
   * Получает подсказки населённых пунктов по введённому тексту.
   */
  async suggest(query: string): Promise<TCitySuggestion[]> {
    const normalizedQuery = normalizeQuery(query);
    if (normalizedQuery.length < MIN_QUERY_LENGTH) {
      return [];
    }
    if (normalizedQuery.length > MAX_QUERY_LENGTH) {
      throw new ErrorCustom('Слишком длинный поисковый запрос', 400);
    }

    const cached = getCachedValue(this.suggestCache, normalizedQuery);
    if (cached !== undefined) {
      return cached;
    }

    const pendingRequest = this.suggestRequests.get(normalizedQuery);
    if (pendingRequest) {
      return pendingRequest;
    }

    const request = this.requestSuggestions(normalizedQuery)
      .then((suggestions) => {
        setCachedValue(
          this.suggestCache,
          normalizedQuery,
          suggestions,
          SUGGEST_CACHE_TTL_MS
        );
        return suggestions;
      })
      .finally(() => {
        this.suggestRequests.delete(normalizedQuery);
      });

    this.suggestRequests.set(normalizedQuery, request);
    return request;
  }

  /**
   * Получает координаты и административные данные выбранного населённого пункта.
   */
  async resolve(uri: string): Promise<TCityData> {
    const normalizedUri = uri.trim();
    if (
      !normalizedUri ||
      normalizedUri.length > 4096 ||
      !normalizedUri.startsWith('ymapsbm1://geo?')
    ) {
      throw new ErrorCustom('Некорректный идентификатор города', 400);
    }

    const cached = getCachedValue(this.resolveCache, normalizedUri);
    if (cached !== undefined) {
      return cached;
    }

    const pendingRequest = this.resolveRequests.get(normalizedUri);
    if (pendingRequest) {
      return pendingRequest;
    }

    const request = this.requestCity(normalizedUri)
      .then((city) => {
        setCachedValue(this.resolveCache, normalizedUri, city, RESOLVE_CACHE_TTL_MS);
        return city;
      })
      .finally(() => {
        this.resolveRequests.delete(normalizedUri);
      });

    this.resolveRequests.set(normalizedUri, request);
    return request;
  }

  /**
   * Определяет город по координате, выбранной на карте.
   */
  async resolvePoint(point: TGeoPoint): Promise<TCityData> {
    if (
      !Number.isFinite(point.lat) ||
      !Number.isFinite(point.lon) ||
      point.lat < -90 ||
      point.lat > 90 ||
      point.lon < -180 ||
      point.lon > 180
    ) {
      throw new ErrorCustom('Некорректные координаты точки', 400);
    }

    const cacheKey = `point:${point.lat.toFixed(6)}:${point.lon.toFixed(6)}`;
    const cached = getCachedValue(this.resolveCache, cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    const pendingRequest = this.resolveRequests.get(cacheKey);
    if (pendingRequest) {
      return pendingRequest;
    }

    const request = this.requestCityByPoint(point.lat, point.lon)
      .then((city) => {
        setCachedValue(this.resolveCache, cacheKey, city, RESOLVE_CACHE_TTL_MS);
        return city;
      })
      .finally(() => {
        this.resolveRequests.delete(cacheKey);
      });

    this.resolveRequests.set(cacheKey, request);
    return request;
  }

  private async requestSuggestions(query: string): Promise<TCitySuggestion[]> {
    const apiKey = process.env.YANDEX_SUGGEST_API_KEY;
    if (!apiKey) {
      throw new ErrorCustom('Не настроен сервис подсказок городов', 503);
    }

    const url = new URL(SUGGEST_URL);
    url.searchParams.set('apikey', apiKey);
    url.searchParams.set('text', query);
    url.searchParams.set('lang', 'ru_RU');
    url.searchParams.set('results', '7');
    url.searchParams.set('types', 'locality');
    url.searchParams.set('print_address', '1');
    url.searchParams.set('attrs', 'uri');
    url.searchParams.set('countries', COUNTRIES);

    const response = await this.fetchJson<TYandexSuggestResponse>(url, 'подсказок');
    if (response.results !== undefined && !Array.isArray(response.results)) {
      throw new ErrorCustom('Некорректный ответ сервиса подсказок городов', 502);
    }

    return (response.results ?? []).flatMap((item) => {
      const uri = item.uri?.trim();
      const locality = item.title?.text?.trim();
      if (!uri || !uri.startsWith('ymapsbm1://geo?') || !locality) {
        return [];
      }

      const components = item.address?.component ?? [];
      const region =
        getComponentName(components, 'PROVINCE', true) ||
        getComponentName(components, 'AREA', true) ||
        item.subtitle?.text?.trim() ||
        undefined;
      const country = getComponentName(components, 'COUNTRY');
      const displayName =
        item.address?.formatted_address?.trim() ||
        [locality, region, country].filter(Boolean).join(', ');

      return [
        {
          uri,
          locality,
          ...(region ? { region } : {}),
          ...(country ? { country } : {}),
          displayName,
        },
      ];
    });
  }

  private async requestCity(uri: string): Promise<TCityData> {
    const apiKey = process.env.YANDEX_GEOCODER_API_KEY;
    if (!apiKey) {
      throw new ErrorCustom('Не настроен сервис координат городов', 503);
    }

    const url = new URL(GEOCODER_URL);
    url.searchParams.set('apikey', apiKey);
    url.searchParams.set('uri', uri);
    url.searchParams.set('lang', 'ru_RU');
    url.searchParams.set('format', 'json');
    url.searchParams.set('results', '1');

    const response = await this.fetchJson<TYandexGeocoderResponse>(url, 'координат');
    const geoObject =
      response.response?.GeoObjectCollection?.featureMember?.[0]?.GeoObject;

    return parseGeocoderCity(geoObject, uri);
  }

  private async requestCityByPoint(lat: number, lon: number): Promise<TCityData> {
    const apiKey = process.env.YANDEX_GEOCODER_API_KEY;
    if (!apiKey) {
      throw new ErrorCustom('Не настроен сервис координат городов', 503);
    }

    const url = new URL(GEOCODER_URL);
    url.searchParams.set('apikey', apiKey);
    url.searchParams.set('geocode', `${lon},${lat}`);
    url.searchParams.set('kind', 'locality');
    url.searchParams.set('lang', 'ru_RU');
    url.searchParams.set('format', 'json');
    url.searchParams.set('results', '1');

    const response = await this.fetchJson<TYandexGeocoderResponse>(url, 'координат');
    const geoObject =
      response.response?.GeoObjectCollection?.featureMember?.[0]?.GeoObject;

    return parseGeocoderCity(geoObject);
  }

  private async fetchJson<T>(url: URL, resourceName: string): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          Referer: getYandexReferer(),
        },
      });

      if (!response.ok) {
        if (response.status === 429) {
          throw new ErrorCustom('Превышен лимит запросов к сервису городов', 429);
        }
        throw new ErrorCustom(`Сервис ${resourceName} временно недоступен`, 502);
      }

      const data = (await response.json()) as T & { message?: string };
      if (data.message) {
        throw new ErrorCustom(`Сервис ${resourceName} вернул ошибку`, 502);
      }

      return data;
    } catch (error) {
      if (error instanceof ErrorCustom) {
        throw error;
      }
      if (controller.signal.aborted) {
        throw new ErrorCustom(`Сервис ${resourceName} не ответил вовремя`, 504);
      }
      throw new ErrorCustom(`Сервис ${resourceName} временно недоступен`, 502);
    } finally {
      clearTimeout(timeout);
    }
  }
}

export const cityService = new CityService();
