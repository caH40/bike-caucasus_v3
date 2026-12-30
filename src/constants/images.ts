/**
 * Максимальный размер изображения, загружаемого напрямую в облако.
 */
export const IMAGE_MAX_SIZE_BYTES = 15 * 1024 * 1024;

/**
 * Общий временный префикс для всех загружаемых изображений.
 * Для него должно быть настроено удаление через 24 часа.
 */
export const IMAGE_TEMP_PREFIX = 'trails/images/tmp/';

/**
 * Время действия ссылки на прямую загрузку в облако.
 */
export const IMAGE_UPLOAD_EXPIRES_SECONDS = 10 * 60;

/**
 * Время действия подписанного upload-ticket.
 */
export const IMAGE_TICKET_TTL_SECONDS = 24 * 60 * 60;

/**
 * Разрешённые MIME-типы и расширения загружаемых изображений.
 */
export const IMAGE_MIME_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

export type TImageMime = keyof typeof IMAGE_MIME_TYPES;

/**
 * Сущности, для которых доступна прямая загрузка изображений.
 */
export const IMAGE_UPLOAD_ENTITIES = [
  'trail',
  'news',
  'championship',
  'organizer',
  'campOrganizer',
  'profile',
  'camp',
] as const;

export type TImageUploadEntity = (typeof IMAGE_UPLOAD_ENTITIES)[number];

/**
 * Префиксы постоянных ключей изображений по типу сущности.
 */
export const IMAGE_FINAL_PREFIXES: Record<TImageUploadEntity, string> = {
  trail: 'trail_image_',
  news: 'news_image_',
  championship: 'championship_image_',
  organizer: 'organizer_image_',
  campOrganizer: 'camp_organizer_image_',
  profile: 'user_image_',
  camp: 'camp_poster_',
};

/**
 * Приводит MIME-тип или расширение файла к разрешённому MIME-типу.
 */
export function normalizeImageMime(value: string): TImageMime | null {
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
