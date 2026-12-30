'use server';

import { revalidatePath } from 'next/cache';

import { getServerSession } from '@/lib/auth-session';
import { checkUserAccess } from '@/libs/utils/auth/checkUserPermission';
import { CampService } from '@/services/Camp';
import { CampRegistrationService } from '@/services/CampRegistration';
import { CampOrganizerService } from '@/services/CampOrganizer';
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
import type {
  TCampRegistrationActionResult,
  TCampRegistrationStatus,
  TDtoCampParticipant,
  TDtoCampRegistration,
  TDtoCampRegistrationState,
} from '@/types/camp-registration';
import type { TDtoCampOrganizer } from '@/types/dto.types';
import type { ServerResponse } from '@/types/index.interface';

/**
 * Получает состояние регистрации текущего пользователя на сбор.
 */
export async function getCampRegistrationState({
  urlSlug,
}: {
  urlSlug: string;
}): Promise<ServerResponse<TDtoCampRegistrationState | null>> {
  try {
    const session = await getServerSession();
    return await new CampRegistrationService().getState({
      urlSlug,
      userId: session?.user.idDB ?? null,
    });
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Получает публичный список зарегистрированных участников сбора.
 */
export async function getCampParticipants({
  urlSlug,
}: {
  urlSlug: string;
}): Promise<ServerResponse<TDtoCampParticipant[] | null>> {
  try {
    return await new CampRegistrationService().getPublicParticipants({ urlSlug });
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Регистрирует текущего пользователя на бесплатный сбор.
 */
export async function registerForCamp({
  urlSlug,
}: {
  urlSlug: string;
}): Promise<ServerResponse<TCampRegistrationActionResult | null>> {
  try {
    const session = await getServerSession();
    const userId = session?.user.idDB;

    if (!userId) {
      throw new Error('Для регистрации на сбор необходимо авторизоваться.');
    }

    const res = await new CampRegistrationService().register({ urlSlug, userId });

    if (res.ok) {
      revalidatePath('/camps');
      revalidatePath(`/camps/${urlSlug}`);
      revalidatePath(`/moderation/camps/edit/${urlSlug}`);
    }

    return res;
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Отменяет регистрацию текущего пользователя на сбор.
 */
export async function cancelCampRegistration({
  urlSlug,
}: {
  urlSlug: string;
}): Promise<ServerResponse<TCampRegistrationActionResult | null>> {
  try {
    const session = await getServerSession();
    const userId = session?.user.idDB;

    if (!userId) {
      throw new Error('Для отмены регистрации необходимо авторизоваться.');
    }

    const res = await new CampRegistrationService().cancel({ urlSlug, userId });

    if (res.ok) {
      revalidatePath('/camps');
      revalidatePath(`/camps/${urlSlug}`);
      revalidatePath(`/moderation/camps/edit/${urlSlug}`);
    }

    return res;
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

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
  organizer: TDtoCampOrganizer;
}> {
  const { userIdDB } = await checkUserAccess('moderation.organizer');
  const organizerRes = await new CampOrganizerService().getOneForModerate({ userIdDB });

  if (!organizerRes.ok || !organizerRes.data) {
    throw new Error('У вас нет созданного Организатора сборов для управления ими.');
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
export async function getCampOrganizer(): Promise<
  ServerResponse<TDtoCampOrganizer | null>
> {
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
    const { organizerId, userIdDB } = await getCampOrganizerContext();
    const res = await new CampService().put({
      urlSlug,
      organizerId,
      userId: userIdDB,
      data,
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

/**
 * Удаляет сбор организатора текущего пользователя.
 */
export async function deleteCamp({
  urlSlug,
}: {
  urlSlug: string;
}): Promise<ServerResponse<null>> {
  try {
    const { organizerId } = await getCampOrganizerContext();
    const response = await new CampService().delete({ urlSlug, organizerId });

    if (response.ok) {
      revalidatePath('/moderation/camps');
      revalidatePath(`/moderation/camps/edit/${urlSlug}`);
      revalidatePath('/camps');
      revalidatePath(`/camps/${urlSlug}`);
      revalidatePath('/calendar');
    }

    return response;
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Получает участников сбора для организатора.
 */
export async function getCampRegistrations({
  urlSlug,
}: {
  urlSlug: string;
}): Promise<ServerResponse<TDtoCampRegistration[] | null>> {
  try {
    const { organizerId } = await getCampOrganizerContext();
    return await new CampRegistrationService().getManyByCamp({ urlSlug, organizerId });
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}

/**
 * Изменяет статус регистрации участника организатором.
 */
export async function updateCampRegistrationStatus({
  urlSlug,
  registrationId,
  status,
}: {
  urlSlug: string;
  registrationId: string;
  status: TCampRegistrationStatus;
}): Promise<ServerResponse<{ status: TCampRegistrationStatus } | null>> {
  try {
    const { organizerId } = await getCampOrganizerContext();
    const res = await new CampRegistrationService().putStatus({
      urlSlug,
      organizerId,
      registrationId,
      status,
    });

    if (res.ok) {
      revalidatePath('/moderation/camps');
      revalidatePath(`/moderation/camps/edit/${urlSlug}`);
      revalidatePath(`/camps/${urlSlug}`);
    }

    return res;
  } catch (error) {
    errorHandlerClient(parseError(error));
    return handlerErrorDB(error);
  }
}
