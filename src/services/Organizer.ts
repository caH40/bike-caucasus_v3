import { errorLogger } from '@/errors/error';
import { handlerErrorDB } from './mongodb/error';
import { ServerResponse, TServiceEntity } from '@/types/index.interface';
import { Organizer as OrganizerModel } from '@/database/mongodb/Models/Organizer';
import { dtoCOrganizer, dtoCOrganizers } from '@/dto/organizer';
import { userPublicSelect } from '@/constants/populate';
import type { TAuthorFromUser, TOrganizer } from '@/types/models.interface';
import type { TDtoOrganizer } from '@/types/dto.types';
import { deserializeOrganizer } from '@/libs/utils/deserialization/organizer';

import { Cloud } from './cloud';
import { getNextSequenceValue } from './sequence';
import slugify from 'slugify';
import { fileNameFormUrl } from '@/constants/regex';
import { ObjectId } from 'mongoose';
import { ModeratorActionLogService } from './ModerationActionLog';
import { ImageUploadService } from './ImageUpload';
import { parseCityData } from './City';

/**
 * Класс сервиса работы с сущностью Организатор.
 */
export class OrganizerService {
  private errorLogger;
  private handlerErrorDB;
  private entity: TServiceEntity;

  constructor() {
    this.errorLogger = errorLogger;
    this.handlerErrorDB = handlerErrorDB;
    this.entity = 'organizer';
  }

  /**
   * Получить всех Организаторов.
   */
  public async getMany(): Promise<ServerResponse<TDtoOrganizer[] | null>> {
    try {
      const organizersDB = await OrganizerModel.find()
        .populate({
          path: 'creator',
          select: userPublicSelect,
        })
        .lean<(Omit<TOrganizer, 'creator'> & { creator: TAuthorFromUser })[]>();

      const organizers = dtoCOrganizers(organizersDB);

      return { data: organizers, ok: true, message: 'Все организаторы' };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Получить Организатора по _id или по creatorId.
   */
  public async getOne({
    urlSlug,
  }: {
    urlSlug: string;
  }): Promise<ServerResponse<TDtoOrganizer | null>> {
    try {
      const organizerDB = await OrganizerModel.findOne({ urlSlug })
        .populate({
          path: 'creator',
          select: userPublicSelect,
        })
        .lean<Omit<TOrganizer, 'creator'> & { creator: TAuthorFromUser }>();

      if (!organizerDB) {
        throw new Error('Не найден запрашиваемый Организатор!');
      }

      const organizer = dtoCOrganizer(organizerDB);

      return { data: organizer, ok: true, message: 'Организатор найден!' };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Проверка наличия Организатора у Пользователя.
   */
  public async checkHasOrganizer({
    userIdDB,
  }: {
    userIdDB: string;
  }): Promise<ServerResponse<{ urlSlug: string | null } | null>> {
    try {
      const organizerDB = await OrganizerModel.findOne(
        { creator: userIdDB },
        { _id: true, urlSlug: true }
      ).lean<{ _id: ObjectId; urlSlug: string }>();

      return {
        data: { urlSlug: organizerDB ? organizerDB.urlSlug : null },
        ok: true,
        message: 'Если urlSlug существует, значит Организатор создан.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Получить Организатора по creatorId или id модератора для последующей модерации.
   */
  public async getOneForModerate({
    userIdDB,
  }: {
    userIdDB: string;
  }): Promise<ServerResponse<TDtoOrganizer | null>> {
    try {
      const organizerDB = await OrganizerModel.findOne({
        $or: [{ creator: userIdDB }, { moderators: userIdDB }],
      })
        .populate({
          path: 'creator',
          select: userPublicSelect,
        })
        .lean<Omit<TOrganizer, 'creator'> & { creator: TAuthorFromUser }>();

      if (!organizerDB) {
        throw new Error('Не найден запрашиваемый Организатор!');
      }

      const organizer = dtoCOrganizer(organizerDB);

      return { data: organizer, ok: true, message: 'Организатор найден!' };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Создание нового Организатора по _id или по creatorId.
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
      const deserializedFormData = deserializeOrganizer(serializedFormData);
      const address = {
        city: deserializedFormData.address.city,
        cityData: parseCityData(deserializedFormData.address.cityData) ?? null,
      };

      // Проверка на дубликат имени Организатора.
      const isUniqueName = await OrganizerModel.findOne({ name: deserializedFormData.name });
      if (isUniqueName) {
        throw new Error(
          `Организатор с таким названием: ${deserializedFormData.name} уже существует`
        );
      }

      const { posterTicket, logoTicket } = deserializedFormData;

      if (!posterTicket || !logoTicket) {
        throw new Error('Не переданы upload-ticket изображений организатора.');
      }

      if (posterTicket === logoTicket) {
        throw new Error('Один upload-ticket передан для нескольких изображений.');
      }

      const uploadService = new ImageUploadService();
      const posterUpload = await uploadService.promoteUpload({
        ticket: posterTicket,
        userId: creator,
        entity: 'organizer',
        mode: 'create',
      });

      if (!posterUpload.ok || !posterUpload.data) {
        throw new Error(posterUpload.message);
      }

      promotedKeys.push(posterUpload.data.finalKey);
      temporaryKeys.push(posterUpload.data.tempKey);
      const posterUrl = posterUpload.data.url;

      const logoUpload = await uploadService.promoteUpload({
        ticket: logoTicket,
        userId: creator,
        entity: 'organizer',
        mode: 'create',
      });

      if (!logoUpload.ok || !logoUpload.data) {
        throw new Error(logoUpload.message);
      }

      promotedKeys.push(logoUpload.data.finalKey);
      temporaryKeys.push(logoUpload.data.tempKey);
      const logoUrl = logoUpload.data.url;

      // Создание slug из name для url страницы Организатора.
      const sequenceValue = await getNextSequenceValue('organizer');
      const stringRaw = `${sequenceValue}-${deserializedFormData.name}`;
      const urlSlug = slugify(stringRaw, { lower: true, strict: true });

      const response = await OrganizerModel.create({
        name: deserializedFormData.name,
        description: deserializedFormData.description,
        contactInfo: deserializedFormData.contactInfo,
        address,
        posterUrl,
        logoUrl,
        creator,
        urlSlug,
      });

      if (!response._id) {
        throw new Error('Организатор не сохранился в БД!');
      }

      isSaved = true;

      // Логирование действия.
      await ModeratorActionLogService.create({
        moderator: creator,
        changes: {
          description: `Создание организатора: "${response.name}"`,
          params: {
            serializedFormData: 'Данные в формате FormData для создания организатора',
            creator,
          },
        },
        action: 'create',
        entity: this.entity,
        entityIds: [response._id.toString()],
      });

      await Promise.all(temporaryKeys.map((prefix) => cloud.deleteFile({ prefix })));

      return { data: null, ok: true, message: 'Организатор создан, данные сохранены в БД!' };
    } catch (error) {
      if (!isSaved) {
        await Promise.all(
          promotedKeys.map((prefix) => cloud.deleteFile({ prefix }))
        );
      }

      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Создание нового Организатора по _id или по creatorId.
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
      const deserializedFormData = deserializeOrganizer(serializedFormData);
      const address = {
        city: deserializedFormData.address.city,
        cityData: parseCityData(deserializedFormData.address.cityData) ?? null,
      };
      const organizerId = deserializedFormData.organizerId;

      if (!organizerId) {
        throw new Error('Не передан _id организатора для редактирования.');
      }

      const organizerDB = await OrganizerModel.findOne(
        { _id: organizerId, creator: moderator },
        { posterUrl: true, logoUrl: true }
      ).lean<{ posterUrl?: string | null; logoUrl?: string | null }>();

      if (!organizerDB) {
        throw new Error('Не найден редактируемый организатор или нет прав доступа!');
      }

      const { posterTicket, logoTicket } = deserializedFormData;

      if (posterTicket && posterTicket === logoTicket) {
        throw new Error('Один upload-ticket передан для нескольких изображений.');
      }

      const uploadService = new ImageUploadService();
      let posterUrl = '';
      let logoUrl = '';

      if (posterTicket) {
        const posterUpload = await uploadService.promoteUpload({
          ticket: posterTicket,
          userId: moderator,
          entity: 'organizer',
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

      if (logoTicket) {
        const logoUpload = await uploadService.promoteUpload({
          ticket: logoTicket,
          userId: moderator,
          entity: 'organizer',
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
        name: deserializedFormData.name,
        description: deserializedFormData.description,
        contactInfo: deserializedFormData.contactInfo,
        address,
      };

      if (posterUrl) {
        updateData.posterUrl = posterUrl;
      }
      if (logoUrl) {
        updateData.logoUrl = logoUrl;
      }

      const response = await OrganizerModel.findOneAndUpdate(
        { _id: organizerId, creator: moderator },
        updateData
      );

      if (!response._id) {
        throw new Error('Изменения данных Организатора не сохранились в БД!');
      }

      isSaved = true;

      // Логирование действия.
      await ModeratorActionLogService.create({
        moderator,
        changes: {
          description: `Обновление данных организатора: "${response.name}"`,
          params: {
            serializedFormData:
              'Измененные данные в формате FormData для обновления данных организатора',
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

      return {
        data: null,
        ok: true,
        message: 'Изменения данных Организатора сохранились в БД!',
      };
    } catch (error) {
      if (!isSaved) {
        await Promise.all(
          promotedKeys.map((prefix) => cloud.deleteFile({ prefix }))
        );
      }

      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }
}
