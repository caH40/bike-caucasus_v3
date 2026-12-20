'use client';

import { confirmFileUpload, requestFileUpload } from '@/actions/uploads';
import {
  normalizeImageMime,
  IMAGE_MAX_SIZE_BYTES,
  IMAGE_UPLOAD_EXPIRES_SECONDS,
  type TImageMime,
  type TImageUploadEntity,
} from '@/constants/images';
import {
  PDF_MIME_TYPE,
  PDF_MAX_SIZE_BYTES,
  type TFileUploadKind,
} from '@/constants/uploads';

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
 * Проверяет PDF перед прямой загрузкой в облако.
 */
export function validatePdfFile(file: File): string | null {
  if (file.type !== PDF_MIME_TYPE && !file.name.toLowerCase().endsWith('.pdf')) {
    return 'Поддерживаются только PDF-файлы.';
  }

  if (file.size <= 0) {
    return 'Файл пуст.';
  }

  if (file.size > PDF_MAX_SIZE_BYTES) {
    return 'Размер PDF-файла не должен превышать 20 МБ.';
  }

  return null;
}

/**
 * Проверяет файл перед прямой загрузкой в облако по виду файла.
 */
export function validateUploadFile(file: File, uploadKind: TFileUploadKind): string | null {
  return uploadKind === 'pdf' ? validatePdfFile(file) : validateImageFile(file);
}

/**
 * Загружает файл напрямую в облако и возвращает upload-ticket.
 */
export async function uploadFile({
  file,
  uploadKind,
  entity,
  mode,
  scopeId,
}: {
  file: File;
  uploadKind: TFileUploadKind;
  entity: TImageUploadEntity;
  mode: TImageUploadMode;
  scopeId?: string;
}): Promise<string> {
  const validationError = validateUploadFile(file, uploadKind);
  if (validationError) {
    throw new Error(validationError);
  }

  const mime = uploadKind === 'pdf' ? PDF_MIME_TYPE : getImageMime(file);
  if (!mime) {
    throw new Error('Не удалось определить формат файла.');
  }

  const grantResponse = await requestFileUpload({
    uploadKind,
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

  const confirmation = await confirmFileUpload({ ticket });
  if (!confirmation.ok || !confirmation.data) {
    throw new Error(confirmation.message);
  }

  return confirmation.data.ticket;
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
  return uploadFile({ file, uploadKind: 'image', entity, mode, scopeId });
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

      reject(new Error(`Не удалось загрузить файл в облако (HTTP ${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error('Сетевая ошибка при загрузке файла в облако.'));
    xhr.ontimeout = () => reject(new Error('Превышено время загрузки файла в облако.'));

    xhr.send(file);
  });
}
