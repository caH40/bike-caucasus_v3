'use client';

import { confirmImageUpload, requestImageUpload } from '@/actions/images';
import {
  normalizeImageMime,
  IMAGE_MAX_SIZE_BYTES,
  IMAGE_UPLOAD_EXPIRES_SECONDS,
  type TImageMime,
  type TImageUploadEntity,
} from '@/constants/images';

import type { TImageUploadMode } from '@/types/image-upload';

/**
 * Определяет разрешённый MIME-тип изображения по типу или имени файла.
 */
export function getImageMime(file: File): TImageMime | null {
  return normalizeImageMime(file.type) ?? normalizeImageMime(file.name);
}

/**
 * Проверяет изображение перед прямой загрузкой в облако.
 */
export function validateImageFile(file: File): string | null {
  if (!getImageMime(file)) {
    return 'Поддерживаются только изображения JPG, PNG и WebP.';
  }

  if (file.size <= 0) {
    return 'Файл изображения пуст.';
  }

  if (file.size > IMAGE_MAX_SIZE_BYTES) {
    return 'Размер изображения не должен превышать 15 МБ.';
  }

  return null;
}

/**
 * Загружает изображение напрямую в облако и возвращает upload-ticket.
 */
export async function uploadImageFile({
  file,
  entity,
  mode,
  scopeId,
}: {
  file: File;
  entity: TImageUploadEntity;
  mode: TImageUploadMode;
  scopeId?: string;
}): Promise<string> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const mime = getImageMime(file);
  if (!mime) {
    throw new Error('Не удалось определить формат изображения.');
  }

  const grantResponse = await requestImageUpload({
    entity,
    mode,
    scopeId,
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

  const confirmation = await confirmImageUpload({ ticket });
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
    xhr.timeout = IMAGE_UPLOAD_EXPIRES_SECONDS * 1000;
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
