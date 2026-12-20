'use client';

import { useRef, useState } from 'react';

import { uploadImageFile } from '@/libs/utils/image-upload';

import type { TImageUploadEntity } from '@/constants/images';
import type { TImageUploadMode } from '@/types/image-upload';

/**
 * Общая логика прямой загрузки изображений для форм модерации.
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
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const activeUploadsRef = useRef(0);

  const uploadImage = async (file: File): Promise<string> => {
    activeUploadsRef.current += 1;
    setIsUploadingImages(true);

    try {
      return await uploadImageFile({ file, entity, mode, scopeId });
    } finally {
      activeUploadsRef.current = Math.max(activeUploadsRef.current - 1, 0);
      setIsUploadingImages(activeUploadsRef.current > 0);
    }
  };

  return { uploadImage, isUploadingImages };
}
