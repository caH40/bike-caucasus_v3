import { FileUploadService } from './FileUpload';

import type {
  TCreateFileUploadParams,
  TPromoteFileUploadParams,
} from './FileUpload';
import type { ServerResponse } from '@/types/index.interface';
import type {
  TImagePromoted,
  TImageUploadGrant,
} from '@/types/image-upload';

/**
 * Обёртка общего файлового загрузчика для изображений.
 * Сохраняет прежний API для сервисов работы с изображениями.
 */
export class ImageUploadService extends FileUploadService {
  public async createUpload(
    params: Omit<TCreateFileUploadParams, 'uploadKind'>
  ): Promise<ServerResponse<TImageUploadGrant>> {
    return super.createUpload({ ...params, uploadKind: 'image' });
  }

  public async promoteUpload(
    params: Omit<TPromoteFileUploadParams, 'uploadKind'>
  ): Promise<ServerResponse<TImagePromoted>> {
    return super.promoteUpload({ ...params, uploadKind: 'image' });
  }
}
