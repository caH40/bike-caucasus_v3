/**
 * Максимальный размер изображения маршрута, загружаемого напрямую в облако.
 */
export const TRAIL_IMAGE_MAX_SIZE_BYTES = 15 * 1024 * 1024;

/**
 * Префикс временных загрузок. Для него должно быть настроено удаление через 24 часа.
 */
export const TRAIL_IMAGE_TEMP_PREFIX = 'trails/images/tmp/';

/**
 * Время действия ссылки на прямую загрузку в облако.
 */
export const TRAIL_IMAGE_UPLOAD_EXPIRES_SECONDS = 10 * 60;

/**
 * Время действия подписанного upload-ticket.
 */
export const TRAIL_IMAGE_TICKET_TTL_SECONDS = 24 * 60 * 60;

/**
 * Разрешённые MIME-типы и расширения изображений маршрута.
 */
export const TRAIL_IMAGE_MIME_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

export type TTrailImageMime = keyof typeof TRAIL_IMAGE_MIME_TYPES;

/**
 * Приводит MIME-тип или расширение файла к разрешённому MIME-типу.
 */
export function normalizeTrailImageMime(value: string): TTrailImageMime | null {
  const normalized = value.toLowerCase();

  if (
    normalized === 'image/jpeg' ||
    normalized === 'image/jpg' ||
    normalized.endsWith('.jpg') ||
    normalized.endsWith('.jpeg')
  ) {
    return 'image/jpeg';
  }

  if (normalized === 'image/png' || normalized.endsWith('.png')) {
    return 'image/png';
  }

  if (normalized === 'image/webp' || normalized.endsWith('.webp')) {
    return 'image/webp';
  }

  return null;
}
