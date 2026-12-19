'use client';

import {
  confirmTrailImageUpload,
  requestTrailImageUpload,
} from '@/actions/trail-images';
import {
  normalizeTrailImageMime,
  TRAIL_IMAGE_MAX_SIZE_BYTES,
  TRAIL_IMAGE_UPLOAD_EXPIRES_SECONDS,
  type TTrailImageMime,
} from '@/constants/trail-images';

import type { TTrailImageUploadMode } from '@/types/trail-image-upload';

/**
 * Определяет разрешённый MIME-тип изображения маршрута по типу или имени файла.
 */
export function getTrailImageMime(file: File): TTrailImageMime | null {
  return normalizeTrailImageMime(file.type) ?? normalizeTrailImageMime(file.name);
}

/**
 * Проверяет изображение перед прямой загрузкой в облако.
 */
export function validateTrailImageFile(file: File): string | null {
  if (!getTrailImageMime(file)) {
    return 'Поддерживаются только изображения JPG, PNG и WebP.';
  }

  if (file.size <= 0) {
    return 'Файл изображения пуст.';
  }

  if (file.size > TRAIL_IMAGE_MAX_SIZE_BYTES) {
    return 'Размер изображения не должен превышать 15 МБ.';
  }

  return null;
}

/**
 * Загружает изображение маршрута напрямую в облако и возвращает upload-ticket.
 */
export async function uploadTrailImageFile({
  file,
  mode,
  urlSlug,
}: {
  file: File;
  mode: TTrailImageUploadMode;
  urlSlug?: string;
}): Promise<string> {
  const validationError = validateTrailImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const mime = getTrailImageMime(file);
  if (!mime) {
    throw new Error('Не удалось определить формат изображения.');
  }

  const grantResponse = await requestTrailImageUpload({
    mode,
    urlSlug,
    contentType: mime,
    size: file.size,
  });

  if (!grantResponse.ok || !grantResponse.data) {
    throw new Error(grantResponse.message);
  }

  const { ticket, uploadUrl, headers } = grantResponse.data;

  const fileForUpload =
    file.type === mime ? file : new File([file], file.name, { type: mime });
  await uploadToCloud(uploadUrl, fileForUpload, headers);

  const confirmation = await confirmTrailImageUpload({ ticket });
  if (!confirmation.ok || !confirmation.data) {
    throw new Error(confirmation.message);
  }

  return confirmation.data.ticket;
}

/**
 * Загружает файл в облако через presigned PUT.
 */
function uploadToCloud(
  uploadUrl: string,
  file: File,
  headers: Record<string, string>
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open('PUT', uploadUrl);
    xhr.timeout = TRAIL_IMAGE_UPLOAD_EXPIRES_SECONDS * 1000;
    Object.entries(headers).forEach(([name, value]) => {
      // Content-Length браузер выставляет сам и запрещает менять его из JavaScript.
      if (name.toLowerCase() !== 'content-length') {
        xhr.setRequestHeader(name, value);
      }
    });
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }

      reject(new Error(`Не удалось загрузить изображение в облако (HTTP ${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error('Сетевая ошибка при загрузке изображения в облако.'));
    xhr.ontimeout = () => reject(new Error('Превышено время загрузки изображения в облако.'));

    xhr.send(file);
  });
}
