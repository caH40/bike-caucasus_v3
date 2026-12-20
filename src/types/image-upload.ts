import type { TImageUploadEntity } from '@/constants/images';

/**
 * Сценарий, в котором запрашивается загрузка изображения.
 */
export type TImageUploadMode = 'create' | 'edit';

/**
 * Разрешение на прямую загрузку изображения в облако.
 */
export type TImageUploadGrant = {
  ticket: string;
  uploadUrl: string;
  headers: Record<string, string>;
  uploadExpiresAt: number;
  ticketExpiresAt: number;
  maxSizeBytes: number;
};

/**
 * Подтверждённая загрузка изображения.
 */
export type TImageUploaded = {
  ticket: string;
};

/**
 * Результат переноса изображения из временного хранилища в постоянное.
 */
export type TImagePromoted = {
  url: string;
  finalKey: string;
  tempKey: string;
};

/**
 * Параметры запроса разрешения на загрузку.
 */
export type TImageUploadRequest = {
  entity: TImageUploadEntity;
  mode: TImageUploadMode;
  scopeId?: string;
};
