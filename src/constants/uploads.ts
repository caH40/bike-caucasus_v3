import {
  IMAGE_FINAL_PREFIXES,
  IMAGE_MAX_SIZE_BYTES,
  IMAGE_UPLOAD_ENTITIES,
} from '@/constants/images';
import type { TImageUploadEntity } from '@/constants/images';

/**
 * Виды файлов, загружаемых напрямую в облако.
 */
export const FILE_UPLOAD_KINDS = ['image', 'pdf', 'gpx'] as const;

export type TFileUploadKind = (typeof FILE_UPLOAD_KINDS)[number];
export const FILE_UPLOAD_ENTITIES = [...IMAGE_UPLOAD_ENTITIES, 'distance', 'camp'] as const;
export type TFileUploadEntity = (typeof FILE_UPLOAD_ENTITIES)[number];

/**
 * Лимит размера PDF-файла.
 */
export const PDF_MAX_SIZE_BYTES = 20 * 1024 * 1024;

export const PDF_MIME_TYPE = 'application/pdf';

/**
 * Лимит размера GPX-файла.
 */
export const GPX_MAX_SIZE_BYTES = 25 * 1024 * 1024;

export const GPX_MIME_TYPE = 'application/gpx+xml';

/**
 * Префикс постоянного ключа для PDF-протоколов новостей.
 */
export const NEWS_PDF_FINAL_PREFIX = 'news_pdf_';

/**
 * Максимальный размер файла для вида загрузки.
 */
export function getFileUploadLimit(kind: TFileUploadKind): number {
  if (kind === 'pdf') {
    return PDF_MAX_SIZE_BYTES;
  }

  if (kind === 'gpx') {
    return GPX_MAX_SIZE_BYTES;
  }

  return IMAGE_MAX_SIZE_BYTES;
}

/**
 * Префикс постоянного ключа для вида файла и сущности.
 * null — сочетание вида и сущности не поддерживается.
 */
export function getFileFinalPrefix(
  kind: TFileUploadKind,
  entity: TFileUploadEntity
): string | null {
  if (kind === 'image') {
    return entity in IMAGE_FINAL_PREFIXES
      ? IMAGE_FINAL_PREFIXES[entity as TImageUploadEntity]
      : null;
  }

  if (kind === 'pdf' && entity === 'news') {
    return NEWS_PDF_FINAL_PREFIX;
  }

  if (kind === 'gpx' && entity === 'trail') {
    return 'trail_track_gpx_';
  }

  if (kind === 'gpx' && entity === 'distance') {
    return 'distance_track_gpx_';
  }

  if (kind === 'gpx' && entity === 'camp') {
    return 'camp_track_gpx_';
  }

  return null;
}
