/**
 * Сценарий, в котором запрашивается загрузка изображения маршрута.
 */
export type TTrailImageUploadMode = 'create' | 'edit';

/**
 * Разрешение на прямую загрузку изображения в облако.
 */
export type TTrailImageUploadGrant = {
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
export type TTrailImageUploaded = {
  ticket: string;
};

/**
 * Результат переноса изображения из временного хранилища в постоянное.
 */
export type TTrailImagePromoted = {
  url: string;
  finalKey: string;
  tempKey: string;
};
