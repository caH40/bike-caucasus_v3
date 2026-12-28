'use server';

import { revalidatePath } from 'next/cache';

import { checkUserAccess } from '@/libs/utils/auth/checkUserPermission';
import { CampService } from '@/services/Camp';
import { OrganizerService } from '@/services/Organizer';
import { errorHandlerClient } from './error-handler';
import { parseError } from '@/errors/parse';
import { handlerErrorDB } from '@/services/mongodb/error';
import type {
  TCampFormValues,
  TCampLegalDocumentForm,
  TCampProgramDayForm,
  TDtoCampForEdit,
  TDtoCampListItem,
} from '@/types/camp-form';
import type { TCampPublic } from '@/types/camp-view';
import type { TDtoOrganizer } from '@/types/dto.types';
import type { ServerResponse } from '@/types/index.interface';

/**
 * Получает опубликованные сборы для публичных страниц.
 */
export async function getPublishedCamps(): Promise<ServerResponse<TCampPublic[] | null>> {
  try {
    return await new CampService().getManyPublished();
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Получает опубликованный сбор по urlSlug.
 */
export async function getPublishedCampByUrlSlug({
  urlSlug,
}: {
  urlSlug: string;
}): Promise<ServerResponse<TCampPublic | null>> {
  try {
    return await new CampService().getOnePublishedByUrlSlug({ urlSlug });
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

async function getCampOrganizerContext(): Promise<{
  userIdDB: string;
  organizerId: string;
  organizer: TDtoOrganizer;
}> {
  const { userIdDB } = await checkUserAccess('moderation.organizer');
  const organizerRes = await new OrganizerService().getOneForModerate({ userIdDB });

  if (!organizerRes.ok || !organizerRes.data) {
    throw new Error('У вас нет созданного Организатора для управления сборами.');
  }

  return {
    userIdDB,
    organizerId: organizerRes.data._id,
    organizer: organizerRes.data,
  };
}

/**
 * Получает организатора текущего пользователя для страниц управления сборами.
 */
export async function getCampOrganizer(): Promise<ServerResponse<TDtoOrganizer | null>> {
  try {
    const { organizer } = await getCampOrganizerContext();

    return { data: organizer, ok: true, message: 'Организатор сбора.' };
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Получает сборы организатора текущего пользователя.
 */
export async function getCampsForOrganizer(): Promise<
  ServerResponse<TDtoCampListItem[] | null>
> {
  try {
    const { organizerId } = await getCampOrganizerContext();
    return await new CampService().getManyByOrganizer({ organizerId });
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Получает сбор организатора для редактирования.
 */
export async function getCampForOrganizerEdit({
  urlSlug,
}: {
  urlSlug: string;
}): Promise<ServerResponse<TDtoCampForEdit | null>> {
  try {
    const { organizerId } = await getCampOrganizerContext();
    return await new CampService().getOneForEdit({ urlSlug, organizerId });
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Создаёт сбор от имени организатора текущего пользователя.
 */
export async function createCamp(
  data: TCampFormValues
): Promise<ServerResponse<{ _id: string; urlSlug: string } | null>> {
  try {
    const { organizerId, userIdDB } = await getCampOrganizerContext();
    const res = await new CampService().post({
      data,
      organizerId,
      authorId: userIdDB,
    });

    if (res.ok) {
      revalidatePath('/moderation/camps');
      revalidatePath('/camps');
      if (res.data) {
        revalidatePath(`/camps/${res.data.urlSlug}`);
      }
    }

    return res;
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Обновляет сбор организатора текущего пользователя.
 */
export async function updateCamp({
  urlSlug,
  data,
}: {
  urlSlug: string;
  data: TCampFormValues;
}): Promise<ServerResponse<TDtoCampForEdit | null>> {
  try {
    const { organizerId } = await getCampOrganizerContext();
    const res = await new CampService().put({ urlSlug, organizerId, data });

    if (res.ok) {
      revalidatePath('/moderation/camps');
      revalidatePath(`/moderation/camps/edit/${urlSlug}`);
      revalidatePath('/camps');
      revalidatePath(`/camps/${urlSlug}`);
    }

    return res;
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Сохраняет программу дней сбора организатора.
 */
export async function updateCampProgram({
  urlSlug,
  program,
}: {
  urlSlug: string;
  program: TCampProgramDayForm[];
}): Promise<ServerResponse<TCampProgramDayForm[] | null>> {
  try {
    const { organizerId, userIdDB } = await getCampOrganizerContext();
    const res = await new CampService().putProgram({
      urlSlug,
      organizerId,
      userId: userIdDB,
      program,
    });

    if (res.ok) {
      revalidatePath('/moderation/camps');
      revalidatePath(`/moderation/camps/edit/${urlSlug}`);
      revalidatePath('/camps');
      revalidatePath(`/camps/${urlSlug}`);
    }

    return res;
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Сохраняет правовые документы сбора.
 */
export async function updateCampLegalDocuments({
  urlSlug,
  documents,
}: {
  urlSlug: string;
  documents: TCampLegalDocumentForm[];
}): Promise<ServerResponse<TCampLegalDocumentForm[] | null>> {
  try {
    const { organizerId } = await getCampOrganizerContext();
    const res = await new CampService().putLegalDocuments({
      urlSlug,
      organizerId,
      documents,
    });

    if (res.ok) {
      revalidatePath('/moderation/camps');
      revalidatePath(`/moderation/camps/edit/${urlSlug}`);
      revalidatePath('/camps');
      revalidatePath(`/camps/${urlSlug}`);
    }

    return res;
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}
