'use server';

import { errorLogger } from '@/errors/error';
import { getServerSession } from '@/lib/auth-session';
import { PermissionsService } from '@/services/Permissions';
import { TrailImageUploadService } from '@/services/TrailImageUpload';
import { handlerErrorDB } from '@/services/mongodb/error';

import type { ServerResponse } from '@/types/index.interface';
import type {
  TTrailImageUploaded,
  TTrailImageUploadGrant,
  TTrailImageUploadMode,
} from '@/types/trail-image-upload';

/**
 * Запрашивает разрешение на прямую загрузку изображения маршрута в облако.
 */
export async function requestTrailImageUpload({
  mode,
  urlSlug,
  contentType,
  size,
}: {
  mode: TTrailImageUploadMode;
  urlSlug?: string;
  contentType: string;
  size: number;
}): Promise<ServerResponse<TTrailImageUploadGrant>> {
  try {
    const session = await getServerSession();
    const userId = session?.user.idDB;

    if (!userId) {
      throw new Error('Нет авторизации, нет idDB!');
    }

    if (mode === 'create') {
      const permissions = session.user.role?.permissions ?? [];
      const canCreate = permissions.some(
        (permission) =>
          permission === 'moderation.trails.create' || permission === 'all'
      );

      if (!canCreate) {
        throw new Error('У вас нет прав для создания маршрута!');
      }
    } else if (mode === 'edit') {
      if (!urlSlug) {
        throw new Error('Некорректный или отсутствующий urlSlug!');
      }

      const permission = await PermissionsService.checkPermission({
        entity: 'trail',
        urlSlug,
        idUserDB: userId,
        permission: 'moderation.trails.edit',
      });

      if (!permission.ok) {
        throw new Error(permission.message);
      }
    } else {
      throw new Error('Некорректный сценарий загрузки изображения.');
    }

    const uploadService = new TrailImageUploadService();

    return await uploadService.createUpload({
      userId,
      mode,
      urlSlug,
      contentType,
      size,
    });
  } catch (error) {
    errorLogger(error);
    return { ...handlerErrorDB(error), data: null };
  }
}

/**
 * Подтверждает, что изображение маршрута действительно загружено в облако.
 */
export async function confirmTrailImageUpload({
  ticket,
}: {
  ticket: string;
}): Promise<ServerResponse<TTrailImageUploaded>> {
  try {
    const session = await getServerSession();
    const userId = session?.user.idDB;

    if (!userId) {
      throw new Error('Нет авторизации, нет idDB!');
    }

    const uploadService = new TrailImageUploadService();

    return await uploadService.completeUpload({ ticket, userId });
  } catch (error) {
    errorLogger(error);
    return { ...handlerErrorDB(error), data: null };
  }
}
