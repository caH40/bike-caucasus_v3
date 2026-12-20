'use client';

import { useRef, useState } from 'react';

import { uploadFile } from '@/libs/utils/file-upload';

import type { TImageUploadEntity } from '@/constants/images';
import type { TFileUploadKind } from '@/constants/uploads';
import type { TImageUploadMode } from '@/types/image-upload';

/**
 * Общая логика прямой загрузки файлов для форм модерации.
 */
export function useFileUpload({
  uploadKind,
  entity,
  mode,
  scopeId,
}: {
  uploadKind: TFileUploadKind;
  entity: TImageUploadEntity;
  mode: TImageUploadMode;
  scopeId?: string;
}) {
  const [isUploadingFiles, setIsUploadingFiles] = useState(false);
  const activeUploadsRef = useRef(0);

  const uploadFileForForm = async (file: File): Promise<string> => {
    activeUploadsRef.current += 1;
    setIsUploadingFiles(true);

    try {
      return await uploadFile({ file, uploadKind, entity, mode, scopeId });
    } finally {
      activeUploadsRef.current = Math.max(activeUploadsRef.current - 1, 0);
      setIsUploadingFiles(activeUploadsRef.current > 0);
    }
  };

  return { uploadFile: uploadFileForForm, isUploadingFiles };
}
