import { IMAGE_FINAL_PREFIXES, IMAGE_MAX_SIZE_BYTES } from '@/constants/images';
import type { TImageUploadEntity } from '@/constants/images';

/**
 * Виды файлов, загружаемых напрямую в облако.
 */
export const FILE_UPLOAD_KINDS = ['image', 'pdf'] as const;

export type TFileUploadKind = (typeof FILE_UPLOAD_KINDS)[number];
export type TFileUploadEntity = TImageUploadEntity;

/**
 * Лимит размера PDF-файла.
 */
export const PDF_MAX_SIZE_BYTES = 20 * 1024 * 1024;

export const PDF_MIME_TYPE = 'application/pdf';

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
    return IMAGE_FINAL_PREFIXES[entity];
  }

  if (kind === 'pdf' && entity === 'news') {
    return NEWS_PDF_FINAL_PREFIX;
  }

  return null;
}
