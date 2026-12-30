'use server';

import { revalidatePath } from 'next/cache';

import { getServerSession } from '@/lib/auth-session';
import { CampOrganizerModel } from '@/database/mongodb/Models/CampOrganizer';
import { CampOrganizerService } from '@/services/CampOrganizer';
import { errorHandlerClient } from './error-handler';
import { parseError } from '@/errors/parse';
import { handlerErrorDB } from '@/services/mongodb/error';
import type { TDtoCampOrganizer } from '@/types/dto.types';
import type { ServerResponse } from '@/types/index.interface';

/**
 * Получение Организатора сборов для публичного отображения.
 */
export async function getCampOrganizerBySlug({
  urlSlug,
}: {
  urlSlug: string;
}): Promise<ServerResponse<TDtoCampOrganizer | null>> {
  try {
    return await new CampOrganizerService().getOne({ urlSlug });
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Проверка наличия Организатора сборов у пользователя.
 */
export async function checkHasCampOrganizer(): Promise<
  ServerResponse<{ urlSlug: string | null } | null>
> {
  try {
    const session = await getServerSession();
    const userIdDB = session?.user.idDB;

    if (!userIdDB) {
      throw new Error('Нет авторизации!');
    }

    const { permissions } = session.user.role;
    if (
      !permissions.some((permission) =>
        ['moderation.organizer.create', 'all'].includes(permission)
      )
    ) {
      throw new Error('Нет прав для создания/модерации Организатора сборов!');
    }

    return await new CampOrganizerService().checkHasOrganizer({ userIdDB });
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Получить Организатора сборов текущего пользователя для модерации.
 */
export async function getCampOrganizerForModerate(): Promise<
  ServerResponse<TDtoCampOrganizer | null>
> {
  try {
    const session = await getServerSession();
    const userIdDB = session?.user.idDB;

    if (!userIdDB) {
      throw new Error('Не получен _id пользователя.');
    }

    return await new CampOrganizerService().getOneForModerate({ userIdDB });
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Получение всех Организаторов сборов.
 */
export async function getCampOrganizers(): Promise<
  ServerResponse<TDtoCampOrganizer[] | null>
> {
  try {
    return await new CampOrganizerService().getMany();
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Сохранение изменений Организатора сборов.
 */
export async function fetchCampOrganizerEdited({
  dataSerialized,
  organizerId,
}: {
  dataSerialized: FormData;
  organizerId: string;
}): Promise<ServerResponse<null>> {
  try {
    const session = await getServerSession();
    const moderator = session?.user.idDB;

    if (!moderator) {
      throw new Error('Нет авторизации, нет idDB!');
    }

    if (
      !session.user.role.permissions.some(
        (permission) => permission === 'moderation.organizer.edit' || permission === 'all'
      )
    ) {
      throw new Error('У вас нет прав для редактирования Организатора сборов!');
    }

    const organizerDB = await CampOrganizerModel.findOne(
      { _id: organizerId, creator: moderator },
      { urlSlug: true }
    ).lean<{ urlSlug: string }>();

    if (!organizerDB) {
      throw new Error('Организатор сборов не найден или нет прав доступа.');
    }

    const res = await new CampOrganizerService().put({
      serializedFormData: dataSerialized,
      moderator,
    });

    revalidatePath('/moderation/camp-organizer/edit');
    revalidatePath('/camp-organizers');
    revalidatePath(`/camp-organizers/${organizerDB.urlSlug}`);
    revalidatePath('/camps');

    return res;
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Создание Организатора сборов.
 */
export async function fetchCampOrganizerCreated(
  formData: FormData
): Promise<ServerResponse<null>> {
  try {
    const session = await getServerSession();
    const creator = session?.user.idDB;

    if (!creator) {
      throw new Error('Нет авторизации, нет idDB!');
    }

    if (
      !session.user.role.permissions.some(
        (permission) =>
          permission === 'moderation.organizer.create' || permission === 'all'
      )
    ) {
      throw new Error('У вас нет прав для создания Организатора сборов!');
    }

    const res = await new CampOrganizerService().post({
      serializedFormData: formData,
      creator,
    });

    revalidatePath('/moderation/camp-organizer/create');
    revalidatePath('/camp-organizers');

    return res;
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}
