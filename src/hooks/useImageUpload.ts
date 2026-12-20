'use client';

import { useFileUpload } from '@/hooks/useFileUpload';

import type { TImageUploadEntity } from '@/constants/images';
import type { TImageUploadMode } from '@/types/image-upload';

/**
 * Обёртка общей загрузки файлов для изображений.
 */
export function useImageUpload({
  entity,
  mode,
  scopeId,
}: {
  entity: TImageUploadEntity;
  mode: TImageUploadMode;
  scopeId?: string;
}) {
  const { uploadFile, isUploadingFiles } = useFileUpload({
    uploadKind: 'image',
    entity,
    mode,
    scopeId,
  });

  return {
    uploadImage: uploadFile,
    isUploadingImages: isUploadingFiles,
  };
}
