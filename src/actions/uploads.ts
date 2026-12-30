'use server';

import { isValidObjectId } from 'mongoose';

import { Organizer as OrganizerModel } from '@/database/mongodb/Models/Organizer';
import { CampOrganizerModel } from '@/database/mongodb/Models/CampOrganizer';
import { CampModel } from '@/database/mongodb/Models/Camp';
import { errorLogger } from '@/errors/error';
import { getServerSession } from '@/lib/auth-session';
import { getFileFinalPrefix } from '@/constants/uploads';
import { FileUploadService } from '@/services/FileUpload';
import { PermissionsService } from '@/services/Permissions';
import { handlerErrorDB } from '@/services/mongodb/error';

import type { TFileUploadEntity, TFileUploadKind } from '@/constants/uploads';
import type { ServerResponse } from '@/types/index.interface';
import type {
  TImageUploadGrant,
  TImageUploadMode,
  TImageUploaded,
} from '@/types/image-upload';

/**
 * Проверяет права пользователя на загрузку файла для сущности.
 */
async function getUploadUserId({
  entity,
  mode,
  scopeId,
}: {
  entity: TFileUploadEntity;
  mode: TImageUploadMode;
  scopeId?: string;
}): Promise<string> {
  const session = await getServerSession();
  const userId = session?.user.idDB;

  if (!userId) {
    throw new Error('Нет авторизации, нет idDB!');
  }

  const permissions = session.user.role?.permissions ?? [];
  const hasPermission = (permission: string) =>
    permissions.includes(permission) || permissions.includes('all');

  if (mode !== 'create' && mode !== 'edit') {
    throw new Error('Некорректный сценарий загрузки файла.');
  }

  if (mode === 'edit' && !scopeId) {
    throw new Error('Не передан идентификатор редактируемой сущности.');
  }

  switch (entity) {
    case 'trail':
      if (mode === 'create') {
        if (!hasPermission('moderation.trails.create')) {
          throw new Error('У вас нет прав для создания маршрута!');
        }
      } else {
        const permission = await PermissionsService.checkPermission({
          entity: 'trail',
          urlSlug: scopeId!,
          idUserDB: userId,
          permission: 'moderation.trails.edit',
        });

        if (!permission.ok) {
          throw new Error(permission.message);
        }
      }
      break;

    case 'news':
      if (mode === 'create') {
        if (!hasPermission('moderation.news.create')) {
          throw new Error('У вас нет прав для создания новости!');
        }
      } else if (!hasPermission('moderation.news.edit')) {
        throw new Error('У вас нет прав для редактирования новости!');
      }
      break;

    case 'championship':
      if (mode === 'create') {
        if (!hasPermission('moderation.championship.create')) {
          throw new Error('У вас нет прав для создания чемпионата!');
        }
      } else if (!hasPermission('moderation.championship.edit')) {
        throw new Error('У вас нет прав для редактирования чемпионата!');
      }
      break;

    case 'distance':
      if (!hasPermission('moderation.distances')) {
        throw new Error('У вас нет прав для работы с дистанциями!');
      }
      break;

    case 'organizer':
      if (mode === 'create') {
        if (!hasPermission('moderation.organizer.create')) {
          throw new Error('У вас нет прав для создания организатора!');
        }
      } else {
        if (!hasPermission('moderation.organizer.edit')) {
          throw new Error('У вас нет прав для редактирования организатора!');
        }

        if (!scopeId || !isValidObjectId(scopeId)) {
          throw new Error('Некорректный идентификатор организатора.');
        }

        const organizer = await OrganizerModel.findOne(
          { _id: scopeId, creator: userId },
          { _id: true }
        ).lean();

        if (!organizer) {
          throw new Error('У вас нет прав для редактирования данного организатора!');
        }
      }
      break;

    case 'campOrganizer':
      if (mode === 'create') {
        if (!hasPermission('moderation.organizer.create')) {
          throw new Error('У вас нет прав для создания организатора сборов!');
        }
      } else {
        if (!hasPermission('moderation.organizer.edit')) {
          throw new Error('У вас нет прав для редактирования организатора сборов!');
        }

        if (!scopeId || !isValidObjectId(scopeId)) {
          throw new Error('Некорректный идентификатор организатора сборов.');
        }

        const organizer = await CampOrganizerModel.findOne(
          { _id: scopeId, creator: userId },
          { _id: true }
        ).lean();

        if (!organizer) {
          throw new Error('У вас нет прав для редактирования данного организатора сборов!');
        }
      }
      break;

    case 'camp': {
      if (!hasPermission('moderation.organizer')) {
        throw new Error('У вас нет прав для загрузки файлов сбора!');
      }

      if (mode === 'edit') {
        const organizer = await OrganizerModel.findOne(
          { $or: [{ creator: userId }, { moderators: userId }] },
          { _id: true }
        ).lean<{ _id: unknown }>();

        if (!organizer) {
          throw new Error('У вас нет созданного организатора сбора!');
        }

        const camp = await CampModel.findOne(
          { urlSlug: scopeId, organizer: organizer._id },
          { _id: true }
        ).lean();

        if (!camp) {
          throw new Error('Сбор не найден или у вас нет доступа к нему!');
        }
      }
      break;
    }

    case 'profile':
      if (mode !== 'edit') {
        throw new Error('Изображение профиля можно только заменить.');
      }

      if (
        !scopeId ||
        session.user.id === undefined ||
        session.user.id === null ||
        String(session.user.id) !== scopeId
      ) {
        throw new Error('Нет прав для изменения изображения чужого профиля!');
      }
      break;

    default:
      throw new Error('Некорректный тип сущности для загрузки файла.');
  }

  return userId;
}

/**
 * Запрашивает разрешение на прямую загрузку файла в облако.
 */
export async function requestFileUpload({
  uploadKind,
  entity,
  mode,
  scopeId,
  contentType,
  size,
}: {
  uploadKind: TFileUploadKind;
  entity: TFileUploadEntity;
  mode: TImageUploadMode;
  scopeId?: string;
  contentType: string;
  size: number;
}): Promise<ServerResponse<TImageUploadGrant>> {
  try {
    if (!getFileFinalPrefix(uploadKind, entity)) {
      throw new Error('Загрузка этого вида файла для сущности не поддерживается.');
    }

    const userId = await getUploadUserId({ entity, mode, scopeId });
    const uploadService = new FileUploadService();

    return await uploadService.createUpload({
      userId,
      uploadKind,
      entity,
      mode,
      scopeId,
      contentType,
      size,
    });
  } catch (error) {
    errorLogger(error);
    return { ...handlerErrorDB(error), data: null };
  }
}

/**
 * Подтверждает, что файл действительно загружен в облако.
 */
export async function confirmFileUpload({
  ticket,
}: {
  ticket: string;
}): Promise<ServerResponse<TImageUploaded>> {
  try {
    const session = await getServerSession();
    const userId = session?.user.idDB;

    if (!userId) {
      throw new Error('Нет авторизации, нет idDB!');
    }

    const uploadService = new FileUploadService();

    return await uploadService.completeUpload({ ticket, userId });
  } catch (error) {
    errorLogger(error);
    return { ...handlerErrorDB(error), data: null };
  }
}
