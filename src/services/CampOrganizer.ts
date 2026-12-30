import slugify from 'slugify';
import { ObjectId } from 'mongoose';

import { CampOrganizerModel } from '@/database/mongodb/Models/CampOrganizer';
import { dtoCampOrganizer, dtoCampOrganizers } from '@/dto/camp-organizer';
import { userPublicSelect } from '@/constants/populate';
import { fileNameFormUrl } from '@/constants/regex';
import { deserializeCampOrganizer } from '@/libs/utils/deserialization/camp-organizer';
import type {
  TAuthorFromUser,
  TCampOrganizer,
} from '@/types/models.interface';
import type { TDtoCampOrganizer } from '@/types/dto.types';
import type {
  ServerResponse,
  TFormCampOrganizerCreate,
  TServiceEntity,
} from '@/types/index.interface';
import { errorLogger } from '@/errors/error';
import { handlerErrorDB } from './mongodb/error';
import { Cloud } from './cloud';
import { getNextSequenceValue } from './sequence';
import { ModeratorActionLogService } from './ModerationActionLog';
import { ImageUploadService } from './ImageUpload';
import { parseCityData } from './City';

type TPopulatedCampOrganizer = Omit<TCampOrganizer, 'creator'> & {
  creator: TAuthorFromUser;
};

function normalizeAddress(
  address: TFormCampOrganizerCreate['address'] | undefined | null
): TCampOrganizer['address'] {
  const city = (address?.city ?? '').trim();

  if (!city) {
    return null;
  }

  return {
    city,
    cityData: parseCityData(address?.cityData) ?? null,
  };
}

/**
 * Сервис работы с Организаторами сборов.
 */
export class CampOrganizerService {
  private errorLogger;
  private handlerErrorDB;
  private entity: TServiceEntity;

  constructor() {
    this.errorLogger = errorLogger;
    this.handlerErrorDB = handlerErrorDB;
    this.entity = 'campOrganizer';
  }

  /**
   * Получить всех Организаторов сборов.
   */
  public async getMany(): Promise<ServerResponse<TDtoCampOrganizer[] | null>> {
    try {
      const organizersDB = await CampOrganizerModel.find()
        .populate({ path: 'creator', select: userPublicSelect })
        .lean<TPopulatedCampOrganizer[]>();

      return {
        data: dtoCampOrganizers(organizersDB),
        ok: true,
        message: 'Организаторы сборов.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Получить Организатора сборов по urlSlug.
   */
  public async getOne({
    urlSlug,
  }: {
    urlSlug: string;
  }): Promise<ServerResponse<TDtoCampOrganizer | null>> {
    try {
      const organizerDB = await CampOrganizerModel.findOne({ urlSlug })
        .populate({ path: 'creator', select: userPublicSelect })
        .lean<TPopulatedCampOrganizer>();

      if (!organizerDB) {
        throw new Error('Не найден запрашиваемый Организатор сборов!');
      }

      return {
        data: dtoCampOrganizer(organizerDB),
        ok: true,
        message: 'Организатор сборов найден!',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Проверить наличие Организатора сборов у пользователя.
   */
  public async checkHasOrganizer({
    userIdDB,
  }: {
    userIdDB: string;
  }): Promise<ServerResponse<{ urlSlug: string | null } | null>> {
    try {
      const organizerDB = await CampOrganizerModel.findOne(
        { creator: userIdDB },
        { _id: true, urlSlug: true }
      ).lean<{ _id: ObjectId; urlSlug: string }>();

      return {
        data: { urlSlug: organizerDB ? organizerDB.urlSlug : null },
        ok: true,
        message: 'Если urlSlug существует, значит Организатор сборов создан.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Получить Организатора сборов, доступного пользователю для управления.
   */
  public async getOneForModerate({
    userIdDB,
  }: {
    userIdDB: string;
  }): Promise<ServerResponse<TDtoCampOrganizer | null>> {
    try {
      const organizerDB = await CampOrganizerModel.findOne({
        $or: [{ creator: userIdDB }, { moderators: userIdDB }],
      })
        .populate({ path: 'creator', select: userPublicSelect })
        .lean<TPopulatedCampOrganizer>();

      if (!organizerDB) {
        throw new Error('Не найден запрашиваемый Организатор сборов!');
      }

      return {
        data: dtoCampOrganizer(organizerDB),
        ok: true,
        message: 'Организатор сборов найден!',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Создать Организатора сборов.
   */
  public async post({
    serializedFormData,
    creator,
  }: {
    serializedFormData: FormData;
    creator: string;
  }): Promise<ServerResponse<null>> {
    const cloud = new Cloud();
    const promotedKeys: string[] = [];
    const temporaryKeys: string[] = [];
    let isSaved = false;

    try {
      const data = deserializeCampOrganizer(serializedFormData);
      const name = (data.name ?? '').trim();
      const description = (data.description ?? '').trim();

      if (!name) {
        throw new Error('Не передано название Организатора сборов.');
      }

      const isUniqueName = await CampOrganizerModel.findOne({ name }).lean();
      if (isUniqueName) {
        throw new Error(`Организатор сборов с таким названием: ${name} уже существует`);
      }

      const { posterTicket, logoTicket } = data;

      if (!posterTicket || !logoTicket) {
        throw new Error('Не переданы upload-ticket изображений организатора сборов.');
      }

      if (posterTicket === logoTicket) {
        throw new Error('Один upload-ticket передан для нескольких изображений.');
      }

      const uploadService = new ImageUploadService();
      const posterUpload = await uploadService.promoteUpload({
        ticket: posterTicket,
        userId: creator,
        entity: 'campOrganizer',
        mode: 'create',
      });

      if (!posterUpload.ok || !posterUpload.data) {
        throw new Error(posterUpload.message);
      }
      promotedKeys.push(posterUpload.data.finalKey);
      temporaryKeys.push(posterUpload.data.tempKey);

      const logoUpload = await uploadService.promoteUpload({
        ticket: logoTicket,
        userId: creator,
        entity: 'campOrganizer',
        mode: 'create',
      });

      if (!logoUpload.ok || !logoUpload.data) {
        throw new Error(logoUpload.message);
      }
      promotedKeys.push(logoUpload.data.finalKey);
      temporaryKeys.push(logoUpload.data.tempKey);

      const sequenceValue = await getNextSequenceValue('campOrganizer');
      const urlSlug = slugify(`${sequenceValue}-${name}`, {
        lower: true,
        strict: true,
      });

      const response = await CampOrganizerModel.create({
        name,
        description,
        contactInfo: data.contactInfo,
        address: normalizeAddress(data.address),
        posterUrl: posterUpload.data.url,
        logoUrl: logoUpload.data.url,
        creator,
        urlSlug,
      });

      if (!response._id) {
        throw new Error('Организатор сборов не сохранился в БД!');
      }
      isSaved = true;

      await ModeratorActionLogService.create({
        moderator: creator,
        changes: {
          description: `Создание организатора сборов: "${response.name}"`,
          params: {
            serializedFormData:
              'Данные в формате FormData для создания организатора сборов',
            creator,
          },
        },
        action: 'create',
        entity: this.entity,
        entityIds: [response._id.toString()],
      });

      await Promise.all(temporaryKeys.map((prefix) => cloud.deleteFile({ prefix })));

      return { data: null, ok: true, message: 'Организатор сборов создан!' };
    } catch (error) {
      if (!isSaved) {
        await Promise.all(promotedKeys.map((prefix) => cloud.deleteFile({ prefix })));
      }

      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Обновить Организатора сборов.
   */
  public async put({
    serializedFormData,
    moderator,
  }: {
    serializedFormData: FormData;
    moderator: string;
  }): Promise<ServerResponse<null>> {
    const cloud = new Cloud();
    const promotedKeys: string[] = [];
    const temporaryKeys: string[] = [];
    const obsoleteFileUrls: string[] = [];
    let isSaved = false;

    try {
      const data = deserializeCampOrganizer(serializedFormData);
      const organizerId = data.organizerId;

      if (!organizerId) {
        throw new Error('Не передан _id организатора сборов для редактирования.');
      }

      const organizerDB = await CampOrganizerModel.findOne({
        _id: organizerId,
        creator: moderator,
      })
        .select('posterUrl logoUrl')
        .lean<Pick<TCampOrganizer, 'posterUrl' | 'logoUrl'>>();

      if (!organizerDB) {
        throw new Error('Не найден редактируемый организатор сборов или нет прав доступа!');
      }

      const name = (data.name ?? '').trim();
      const description = (data.description ?? '').trim();

      if (!name) {
        throw new Error('Не передано название Организатора сборов.');
      }

      const duplicate = await CampOrganizerModel.findOne({
        name,
        _id: { $ne: organizerId },
      }).lean();

      if (duplicate) {
        throw new Error(`Организатор сборов с таким названием: ${name} уже существует`);
      }

      if (data.posterTicket && data.posterTicket === data.logoTicket) {
        throw new Error('Один upload-ticket передан для нескольких изображений.');
      }

      const uploadService = new ImageUploadService();
      let posterUrl: string | null = null;
      let logoUrl: string | null = null;

      if (data.posterTicket) {
        const posterUpload = await uploadService.promoteUpload({
          ticket: data.posterTicket,
          userId: moderator,
          entity: 'campOrganizer',
          mode: 'edit',
          scopeId: organizerId,
        });
        if (!posterUpload.ok || !posterUpload.data) {
          throw new Error(posterUpload.message);
        }
        promotedKeys.push(posterUpload.data.finalKey);
        temporaryKeys.push(posterUpload.data.tempKey);
        posterUrl = posterUpload.data.url;
        if (organizerDB.posterUrl) {
          obsoleteFileUrls.push(organizerDB.posterUrl);
        }
      }

      if (data.logoTicket) {
        const logoUpload = await uploadService.promoteUpload({
          ticket: data.logoTicket,
          userId: moderator,
          entity: 'campOrganizer',
          mode: 'edit',
          scopeId: organizerId,
        });
        if (!logoUpload.ok || !logoUpload.data) {
          throw new Error(logoUpload.message);
        }
        promotedKeys.push(logoUpload.data.finalKey);
        temporaryKeys.push(logoUpload.data.tempKey);
        logoUrl = logoUpload.data.url;
        if (organizerDB.logoUrl) {
          obsoleteFileUrls.push(organizerDB.logoUrl);
        }
      }

      const updateData: Record<string, unknown> = {
        name,
        description,
        contactInfo: data.contactInfo,
        address: normalizeAddress(data.address),
      };
      if (posterUrl) {
        updateData.posterUrl = posterUrl;
      }
      if (logoUrl) {
        updateData.logoUrl = logoUrl;
      }

      const response = await CampOrganizerModel.findOneAndUpdate(
        { _id: organizerId, creator: moderator },
        updateData,
        { new: true }
      );

      if (!response?._id) {
        throw new Error('Изменения данных Организатора сборов не сохранились в БД!');
      }
      isSaved = true;

      await ModeratorActionLogService.create({
        moderator,
        changes: {
          description: `Обновление данных организатора сборов: "${response.name}"`,
          params: {
            serializedFormData:
              'Изменённые данные в формате FormData для обновления организатора сборов',
            moderator,
          },
        },
        action: 'update',
        entity: this.entity,
        entityIds: [response._id.toString()],
      });

      await Promise.all(
        obsoleteFileUrls.map((url) =>
          cloud.deleteFile({ prefix: url.replace(fileNameFormUrl, '$1') })
        )
      );
      await Promise.all(temporaryKeys.map((prefix) => cloud.deleteFile({ prefix })));

      return { data: null, ok: true, message: 'Данные Организатора сборов сохранены!' };
    } catch (error) {
      if (!isSaved) {
        await Promise.all(promotedKeys.map((prefix) => cloud.deleteFile({ prefix })));
      }

      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }
}
