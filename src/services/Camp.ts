import slugify from 'slugify';
import { Types } from 'mongoose';

import {
  CAMP_LEGAL_DOCUMENT_TYPES,
  CAMP_OVERNIGHT_OPTION_TYPES,
  CAMP_PLACE_PRECISION_VALUES,
  CAMP_STATUS_VALUES,
} from '@/constants/camps';
import { bikeTypesMap } from '@/constants/trail';
import { fileNameFormUrl } from '@/constants/regex';
import { getFileFinalPrefix } from '@/constants/uploads';
import { CampModel } from '@/database/mongodb/Models/Camp';
import { CampLegalDocumentModel } from '@/database/mongodb/Models/CampLegalDocument';
import { CampOvernightModel } from '@/database/mongodb/Models/CampOvernight';
import { CampRegistrationModel } from '@/database/mongodb/Models/CampRegistration';
import { CampOrganizerModel } from '@/database/mongodb/Models/CampOrganizer';
import { TransferModel } from '@/database/mongodb/Models/Transfer';
import { User } from '@/database/mongodb/Models/User';
import {
  dtoCampForEdit,
  dtoCampLegalDocumentForEdit,
  dtoCampListItem,
  dtoCampProgramDayForEdit,
} from '@/dto/camp';
import { errorLogger } from '@/errors/error';
import {
  getCampDayStatsFromTrackStats,
  getCampTrackStats,
} from '@/libs/utils/camp-track';
import { getCampDayCityInfo } from '@/libs/utils/camps';
import { getLogoProfile, getUserFullName } from '@/libs/utils/profile';
import { ErrorCustom } from './Error';
import { parseCityData, parseTrailLocationData } from './City';
import { Cloud } from './cloud';
import { FileUploadService } from './FileUpload';
import { handlerErrorDB } from './mongodb/error';
import type {
  TCamp,
  TCampCityInfo,
  TCampLegalDocument,
  TCampManualTransfer,
  TCampOvernightOption,
  TCampOvernightRecord,
  TCampProgramDay,
  TCampProgramDayRecord,
  TCampRecord,
  TCampTrack,
} from '@/types/camp';
import type {
  TCampAttractionForm,
  TCampFormValues,
  TCampLegalDocumentForm,
  TCampOvernightForm,
  TCampProgramDayForm,
  TCampTrackForm,
  TDtoCampForEdit,
  TDtoCampListItem,
} from '@/types/camp-form';
import type {
  TCampContactView,
  TCampPublic,
  TCampTransferView,
  TCampTrainerView,
} from '@/types/camp-view';
import type { IUserModel, TCampOrganizer } from '@/types/models.interface';
import type { TTransfer } from '@/types/transfer';
import type { ServerResponse } from '@/types/index.interface';

type TCampOrganizerPublic = Pick<
  TCampOrganizer,
  '_id' | 'name' | 'urlSlug' | 'logoUrl' | 'contactInfo' | 'creator' | 'moderators'
>;

type TTrainerUserPublic = Pick<
  IUserModel,
  | '_id'
  | 'id'
  | 'person'
  | 'image'
  | 'imageFromProvider'
  | 'provider'
  | 'phone'
  | 'email'
  | 'social'
  | 'preferences'
>;

type THydratedCamp = Omit<TCamp, 'program'> & {
  program: Array<
    Omit<TCampProgramDay, 'overnight'> & {
      overnight: TCampOvernightRecord | null;
    }
  >;
};

function splitLines(value: string): string[] {
  return [
    ...new Set(
      value
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean)
    ),
  ];
}

function splitTags(value: string): string[] {
  return [
    ...new Set(
      value
        .split(/[,\n]/)
        .map((tag) => tag.trim())
        .filter(Boolean)
    ),
  ];
}

function uniqueObjectIds(ids: Types.ObjectId[]): Types.ObjectId[] {
  return [...new Map(ids.map((id) => [id.toString(), id])).values()];
}

function toTrainerContact(user: TTrainerUserPublic): TCampTrainerView {
  const privacy = user.preferences?.privacy;

  return {
    _id: user._id.toString(),
    id: user.id,
    name: getUserFullName({
      person: user.person,
      showPatronymic: user.preferences?.showPatronymic ?? false,
    }),
    phone: privacy?.showPhone ? user.phone ?? null : null,
    email: privacy?.showEmail ? user.email ?? null : null,
    telegram: user.social?.telegram ?? null,
    vk: user.social?.vk ?? null,
    website: null,
    image: getLogoProfile(
      user.imageFromProvider,
      user.provider?.image,
      user.image
    ),
  };
}

function toTransferContact(transfer: TTransfer): TCampTransferView {
  return {
    _id: transfer._id.toString(),
    name: transfer.name,
    phone: transfer.phone,
    email: transfer.email,
    telegram: transfer.telegram,
    vk: transfer.vk,
    website: transfer.website,
    image: transfer.logoUrl,
    vehicle: transfer.vehicle,
    canAccompany: transfer.canAccompany,
    description: transfer.description,
  };
}

function toManualTransferContact(transfer: TCampManualTransfer): TCampTransferView {
  return {
    _id: transfer._id.toString(),
    name: transfer.name,
    phone: transfer.phone,
    email: transfer.email,
    telegram: transfer.telegram,
    vk: transfer.vk,
    website: transfer.website,
    image: transfer.logoUrl,
    vehicle: transfer.vehicle,
    canAccompany: transfer.canAccompany,
    description: transfer.description,
  };
}

function parseDate(value: string, label: string, required: boolean): Date | null {
  const normalized = value.trim();

  if (!normalized) {
    if (required) {
      throw new ErrorCustom(`Поле «${label}» обязательно для заполнения.`, 400);
    }
    return null;
  }

  const date = new Date(`${normalized}T12:00:00.000Z`);

  if (Number.isNaN(date.getTime())) {
    throw new ErrorCustom(`Поле «${label}» содержит некорректную дату.`, 400);
  }

  return date;
}

function parseNumber(
  value: string,
  label: string,
  options: { integer?: boolean; defaultValue?: number } = {}
): number {
  const normalized = value.trim().replace(',', '.');

  if (!normalized) {
    return options.defaultValue ?? 0;
  }

  const number = Number(normalized);

  if (!Number.isFinite(number) || number < 0) {
    throw new ErrorCustom(`Поле «${label}» должно быть неотрицательным числом.`, 400);
  }

  if (options.integer && !Number.isInteger(number)) {
    throw new ErrorCustom(`Поле «${label}» должно быть целым числом.`, 400);
  }

  return number;
}

function parseOptionalNumber(
  value: string,
  label: string,
  options: { integer?: boolean } = {}
): number | null {
  if (!value.trim()) {
    return null;
  }

  return parseNumber(value, label, { ...options, defaultValue: undefined });
}

function validateText(value: string, label: string, min: number, max: number): string {
  const normalized = value.trim();

  if (normalized.length < min) {
    throw new ErrorCustom(`Поле «${label}» должно содержать минимум ${min} символов.`, 400);
  }
  if (normalized.length > max) {
    throw new ErrorCustom(`Поле «${label}» не должно превышать ${max} символов.`, 400);
  }

  return normalized;
}

/**
 * Сервис управления многодневными велосипедными сборами.
 */
export class CampService {
  private errorLogger;
  private handlerErrorDB;

  constructor() {
    this.errorLogger = errorLogger;
    this.handlerErrorDB = handlerErrorDB;
  }

  /**
   * Получает опубликованные сборы для публичных страниц.
   */
  public async getManyPublished(): Promise<ServerResponse<TCampPublic[] | null>> {
    try {
      const campsDB = await CampModel.find({ status: 'published' })
        .sort({ startDate: 1 })
        .lean<TCampRecord[]>();

      const camps = await this.buildPublicCamps(await this.hydrateCamps(campsDB));

      return {
        data: camps,
        ok: true,
        message: 'Опубликованные сборы.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Получает опубликованный сбор по urlSlug.
   */
  public async getOnePublishedByUrlSlug({
    urlSlug,
  }: {
    urlSlug: string;
  }): Promise<ServerResponse<TCampPublic | null>> {
    try {
      const campDB = await CampModel.findOne({ urlSlug, status: 'published' }).lean<TCampRecord>();

      if (!campDB) {
        throw new ErrorCustom('Опубликованный сбор не найден.', 404);
      }

      return {
        data: await this.buildPublicCamp(await this.hydrateCamp(campDB)),
        ok: true,
        message: 'Сбор найден.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Получает сборы организатора для списка в кабинете.
   */
  public async getManyByOrganizer({
    organizerId,
  }: {
    organizerId: string;
  }): Promise<ServerResponse<TDtoCampListItem[] | null>> {
    try {
      const campsDB = await CampModel.find({ organizer: organizerId })
        .sort({ startDate: 1 })
        .lean<TCampRecord[]>();

      return {
        data: campsDB.map(dtoCampListItem),
        ok: true,
        message: 'Сборы организатора.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Получает сбор организатора для формы редактирования.
   */
  public async getOneForEdit({
    urlSlug,
    organizerId,
  }: {
    urlSlug: string;
    organizerId: string;
  }): Promise<ServerResponse<TDtoCampForEdit | null>> {
    try {
      const campDB = await CampModel.findOne({ urlSlug, organizer: organizerId }).lean<TCampRecord>();

      if (!campDB) {
        throw new ErrorCustom('Сбор не найден или у вас нет доступа к нему.', 404);
      }

      return {
        data: dtoCampForEdit(await this.hydrateCamp(campDB)),
        ok: true,
        message: 'Сбор найден.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Создаёт новый сбор от имени организатора.
   */
  public async post({
    data,
    organizerId,
    userId,
  }: {
    data: TCampFormValues;
    organizerId: string;
    userId: string;
  }): Promise<ServerResponse<{ _id: string; urlSlug: string } | null>> {
    let isSaved = false;
    const promotedKeys: string[] = [];
    const temporaryKeys: string[] = [];
    let cloud: Cloud | undefined;

    try {
      const normalized = this.normalizeForm(data);
      const posterTicket = (data.posterTicket ?? '').trim();
      const usedTickets = new Set<string>();
      let posterUrl = normalized.posterUrl;

      if (posterTicket) {
        usedTickets.add(posterTicket);
        const uploadService = new FileUploadService();
        cloud = new Cloud();
        const posterUpload = await uploadService.promoteUpload({
          ticket: posterTicket,
          userId,
          uploadKind: 'image',
          entity: 'camp',
          mode: 'create',
        });

        if (!posterUpload.ok || !posterUpload.data) {
          throw new ErrorCustom(posterUpload.message, 400);
        }

        promotedKeys.push(posterUpload.data.finalKey);
        temporaryKeys.push(posterUpload.data.tempKey);
        posterUrl = posterUpload.data.url;
      }

      const gallery = [...normalized.gallery];
      const inputGallery = Array.isArray(data.gallery) ? data.gallery : [];

      for (const item of inputGallery) {
        const ticket = (item?.ticket ?? '').trim();

        if (!ticket) {
          continue;
        }
        if (usedTickets.has(ticket)) {
          throw new ErrorCustom('Один upload-ticket передан для нескольких изображений.', 400);
        }
        usedTickets.add(ticket);

        const uploadService = new FileUploadService();
        cloud ??= new Cloud();
        const galleryUpload = await uploadService.promoteUpload({
          ticket,
          userId,
          uploadKind: 'image',
          entity: 'camp',
          mode: 'create',
        });

        if (!galleryUpload.ok || !galleryUpload.data) {
          throw new ErrorCustom(galleryUpload.message, 400);
        }

        promotedKeys.push(galleryUpload.data.finalKey);
        temporaryKeys.push(galleryUpload.data.tempKey);
        gallery.push(galleryUpload.data.url);
      }

      const urlSlug = await this.generateUniqueUrlSlug(normalized.name);
      const campDB = await CampModel.create({
        ...normalized,
        posterUrl,
        gallery,
        urlSlug,
        organizer: organizerId,
      });
      isSaved = true;

      if (temporaryKeys.length > 0 && cloud) {
        await Promise.all(temporaryKeys.map((prefix) => cloud!.deleteFile({ prefix })));
      }

      return {
        data: { _id: campDB._id.toString(), urlSlug: campDB.urlSlug },
        ok: true,
        message: 'Сбор создан.',
      };
    } catch (error) {
      if (!isSaved && (promotedKeys.length > 0 || temporaryKeys.length > 0)) {
        const cleanupCloud = cloud ?? new Cloud();
        await Promise.all(
          [...promotedKeys, ...temporaryKeys].map((prefix) =>
            cleanupCloud.deleteFile({ prefix })
          )
        );
      }

      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Обновляет сбор организатора.
   */
  public async put({
    urlSlug,
    organizerId,
    userId,
    data,
  }: {
    urlSlug: string;
    organizerId: string;
    userId: string;
    data: TCampFormValues;
  }): Promise<ServerResponse<TDtoCampForEdit | null>> {
    let isSaved = false;
    const promotedKeys: string[] = [];
    const temporaryKeys: string[] = [];
    let cloud: Cloud | undefined;

    try {
      const campDB = await CampModel.findOne({ urlSlug, organizer: organizerId }).lean<TCampRecord>();

      if (!campDB) {
        throw new ErrorCustom('Сбор не найден или у вас нет доступа к нему.', 404);
      }

      const normalized = this.normalizeForm(data, campDB.meetingPlace);
      const posterTicket = (data.posterTicket ?? '').trim();
      const usedTickets = new Set<string>();
      let posterUrl = normalized.posterUrl;

      if (posterTicket) {
        usedTickets.add(posterTicket);
        const uploadService = new FileUploadService();
        cloud = new Cloud();
        const posterUpload = await uploadService.promoteUpload({
          ticket: posterTicket,
          userId,
          uploadKind: 'image',
          entity: 'camp',
          mode: 'edit',
          scopeId: urlSlug,
        });

        if (!posterUpload.ok || !posterUpload.data) {
          throw new ErrorCustom(posterUpload.message, 400);
        }

        promotedKeys.push(posterUpload.data.finalKey);
        temporaryKeys.push(posterUpload.data.tempKey);
        posterUrl = posterUpload.data.url;
      }

      const gallery = [...normalized.gallery];
      const inputGallery = Array.isArray(data.gallery) ? data.gallery : [];

      for (const item of inputGallery) {
        const ticket = (item?.ticket ?? '').trim();

        if (!ticket) {
          continue;
        }
        if (usedTickets.has(ticket)) {
          throw new ErrorCustom('Один upload-ticket передан для нескольких изображений.', 400);
        }
        usedTickets.add(ticket);

        const uploadService = new FileUploadService();
        cloud ??= new Cloud();
        const galleryUpload = await uploadService.promoteUpload({
          ticket,
          userId,
          uploadKind: 'image',
          entity: 'camp',
          mode: 'edit',
          scopeId: urlSlug,
        });

        if (!galleryUpload.ok || !galleryUpload.data) {
          throw new ErrorCustom(galleryUpload.message, 400);
        }

        promotedKeys.push(galleryUpload.data.finalKey);
        temporaryKeys.push(galleryUpload.data.tempKey);
        gallery.push(galleryUpload.data.url);
      }

      const updatedCamp = await CampModel.findOneAndUpdate(
        { _id: campDB._id },
        {
          $set: {
            ...normalized,
            posterUrl,
            gallery,
          },
        },
        { new: true, runValidators: true }
      ).lean<TCampRecord>();

      if (!updatedCamp) {
        throw new ErrorCustom('Не удалось обновить сбор.', 500);
      }
      isSaved = true;

      if (temporaryKeys.length > 0 && cloud) {
        await Promise.all(temporaryKeys.map((prefix) => cloud!.deleteFile({ prefix })));
      }

      const campImagePrefix = getFileFinalPrefix('image', 'camp');
      if (campImagePrefix) {
        const finalGallery = new Set(gallery);
        const obsoleteUrls = [
          ...(posterTicket && campDB.posterUrl && campDB.posterUrl !== posterUrl
            ? [campDB.posterUrl]
            : []),
          ...campDB.gallery.filter(
            (url) => !finalGallery.has(url) && url.includes(campImagePrefix)
          ),
        ].filter((url) => url.includes(campImagePrefix));

        if (obsoleteUrls.length > 0) {
          cloud ??= new Cloud();
          await Promise.all(
            obsoleteUrls.map((url) =>
              cloud!.deleteFile({ prefix: url.replace(fileNameFormUrl, '$1') })
            )
          );
        }
      }

      return {
        data: dtoCampForEdit(await this.hydrateCamp(updatedCamp)),
        ok: true,
        message: 'Сбор сохранён.',
      };
    } catch (error) {
      if (!isSaved && (promotedKeys.length > 0 || temporaryKeys.length > 0)) {
        const cleanupCloud = cloud ?? new Cloud();
        await Promise.all(
          [...promotedKeys, ...temporaryKeys].map((prefix) =>
            cleanupCloud.deleteFile({ prefix })
          )
        );
      }

      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Сохраняет программу дней сбора и перенумеровывает дни по порядку.
   */
  public async putProgram({
    urlSlug,
    organizerId,
    userId,
    program,
  }: {
    urlSlug: string;
    organizerId: string;
    userId: string;
    program: TCampProgramDayForm[];
  }): Promise<ServerResponse<TCampProgramDayForm[] | null>> {
    const promotedKeys: string[] = [];
    const temporaryKeys: string[] = [];
    let uploadService: FileUploadService | null = null;
    let cloud: Cloud | null = null;

    try {
      const campRecord = await CampModel.findOne({
        urlSlug,
        organizer: organizerId,
      }).lean<TCampRecord>();

      if (!campRecord) {
        throw new ErrorCustom('Сбор не найден или у вас нет доступа к нему.', 404);
      }
      const campDB = await this.hydrateCamp(campRecord);
      const oldOvernightIds = campRecord.program
        .map((day) => day.overnight)
        .filter((id): id is Types.ObjectId => Boolean(id));
      const sameCityForAllDays = Boolean(campDB.sameCityForAllDays);
      const sameOvernightForAllDays = Boolean(campDB.sameOvernightForAllDays);
      let sharedCityInfo: TCampCityInfo | null = null;
      let sharedOvernight: TCampOvernightRecord | null = null;
      if (!Array.isArray(program)) {
        throw new ErrorCustom('Некорректный формат программы дней.', 400);
      }
      if (program.length > 365) {
        throw new ErrorCustom('В программе не может быть больше 365 дней.', 400);
      }

      const existingByNumber = new Map(
        campDB.program.map((day) => [day.dayNumber, day])
      );
      const usedOriginalDays = new Set<number>();
      const usedTickets = new Set<string>();
      const oldImageUrls = new Set<string>();

      for (const day of campDB.program) {
        const city = getCampDayCityInfo(day.cityInfo);

        if (city) {
          if (city.photoUrl) {
            oldImageUrls.add(city.photoUrl);
          }
          city.attractions.forEach((attraction) => {
            if (attraction.imageUrl) {
              oldImageUrls.add(attraction.imageUrl);
            }
          });
        }
        day.tracks.forEach((track) => {
          (track.images ?? []).forEach((url) => {
            if (url) {
              oldImageUrls.add(url);
            }
          });
        });
        day.overnight?.options.forEach((option) => {
          if (option.photoUrl) {
            oldImageUrls.add(option.photoUrl);
          }
        });
      }

      const promoteImage = async (ticket: string, label: string): Promise<string> => {
        if (usedTickets.has(ticket)) {
          throw new ErrorCustom(`${label}: upload-ticket уже используется.`, 400);
        }
        usedTickets.add(ticket);
        uploadService ??= new FileUploadService();
        cloud ??= new Cloud();

        const upload = await uploadService.promoteUpload({
          ticket,
          userId,
          uploadKind: 'image',
          entity: 'camp',
          mode: 'edit',
          scopeId: urlSlug,
        });

        if (!upload.ok || !upload.data) {
          throw new ErrorCustom(`${label}: ${upload.message}`, 400);
        }

        promotedKeys.push(upload.data.finalKey);
        temporaryKeys.push(upload.data.tempKey);
        return upload.data.url;
      };

      const startDateKey = campDB.startDate.toISOString().slice(0, 10);
      const endDateKey = campDB.endDate.toISOString().slice(0, 10);
      const nextProgram: THydratedCamp['program'] = [];

      for (const [index, day] of program.entries()) {
        const dayLabel = `День ${index + 1}`;
        const originalDayNumber = day.originalDayNumber ?? null;
        let existing: THydratedCamp['program'][number] | undefined;

        if (originalDayNumber !== null) {
          if (!Number.isInteger(originalDayNumber)) {
            throw new ErrorCustom(`${dayLabel}: некорректный исходный номер дня.`, 400);
          }
          if (usedOriginalDays.has(originalDayNumber)) {
            throw new ErrorCustom(`${dayLabel}: день указан в программе несколько раз.`, 400);
          }

          existing = existingByNumber.get(originalDayNumber);

          if (!existing) {
            throw new ErrorCustom(
              `${dayLabel}: исходный день не найден. Обновите страницу и повторите попытку.`,
              409
            );
          }

          usedOriginalDays.add(originalDayNumber);
        }

        const date = parseDate(day.date, `Дата ${dayLabel.toLowerCase()}`, true)!;
        const dateKey = date.toISOString().slice(0, 10);

        if (dateKey < startDateKey || dateKey > endDateKey) {
          throw new ErrorCustom(
            `${dayLabel}: дата должна находиться в пределах дат сбора.`,
            400
          );
        }

        const title = validateText(day.title, `Название ${dayLabel.toLowerCase()}`, 1, 200);
        const description = day.description.trim();
        const culturalProgram = (day.culturalProgram ?? '').trim();

        if (description.length > 20000) {
          throw new ErrorCustom(
            `${dayLabel}: описание не должно превышать 20000 символов.`,
            400
          );
        }
        if (culturalProgram.length > 20000) {
          throw new ErrorCustom(
            `${dayLabel}: культурная программа не должна превышать 20000 символов.`,
            400
          );
        }

        const inputTracks: TCampTrackForm[] = Array.isArray(day.tracks) ? day.tracks : [];

        if (inputTracks.length > 20) {
          throw new ErrorCustom(`${dayLabel}: в день можно добавить не более 20 заездов.`, 400);
        }

        const oldTracksById = new Map(
          (existing?.tracks ?? []).map((track) => [track._id.toString(), track])
        );
        const usedTrackIds = new Set<string>();
        const nextTracks: TCampTrack[] = [];

        for (const [trackIndex, track] of inputTracks.entries()) {
          const trackLabel = `${dayLabel.toLowerCase()}, заезд ${trackIndex + 1}`;
          const originalTrackId = (track.originalTrackId ?? '').trim();
          let existingTrack: TCampTrack | undefined;

          if (originalTrackId) {
            if (usedTrackIds.has(originalTrackId)) {
              throw new ErrorCustom(`${trackLabel}: заезд указан несколько раз.`, 400);
            }

            existingTrack = oldTracksById.get(originalTrackId);

            if (!existingTrack) {
              throw new ErrorCustom(
                `${trackLabel}: исходный заезд не найден. Обновите страницу и повторите попытку.`,
                409
              );
            }

            usedTrackIds.add(originalTrackId);
          }

          const title = validateText(
            track.title ?? '',
            `Название ${trackLabel}`,
            1,
            160
          );
          const description = (track.description ?? '').trim();

          if (description.length > 10000) {
            throw new ErrorCustom(
              `${trackLabel}: описание не должно превышать 10000 символов.`,
              400
            );
          }

          const inputImages = Array.isArray(track.images) ? track.images : [];
          const images: string[] = [];

          for (const [imageIndex, image] of inputImages.entries()) {
            let imageUrl = (image.url ?? '').trim();
            const imageTicket = (image.ticket ?? '').trim();

            if (imageTicket) {
              imageUrl = await promoteImage(
                imageTicket,
                `${trackLabel}, изображение ${imageIndex + 1}`
              );
            }

            if (imageUrl) {
              images.push(imageUrl);
            }
          }

          let trackGPX: string | null = existingTrack?.trackGPX ?? null;

          if (!trackGPX) {
            trackGPX = (track.trackGPX ?? '').trim() || null;
          }

          const ticket = (track.trackGPXTicket ?? '').trim();

          if (ticket) {
            if (usedTickets.has(ticket)) {
              throw new ErrorCustom('Один upload-ticket передан для нескольких заездов.', 400);
            }
            usedTickets.add(ticket);

            uploadService ??= new FileUploadService();
            cloud ??= new Cloud();

            const upload = await uploadService.promoteUpload({
              ticket,
              userId,
              uploadKind: 'gpx',
              entity: 'camp',
              mode: 'edit',
              scopeId: urlSlug,
            });

            if (!upload.ok || !upload.data) {
              throw new ErrorCustom(upload.message, 400);
            }

            promotedKeys.push(upload.data.finalKey);
            temporaryKeys.push(upload.data.tempKey);
            trackGPX = upload.data.url;
          }

          if (!trackGPX) {
            throw new ErrorCustom(`${trackLabel}: загрузите GPX-файл.`, 400);
          }

          const trackStats = getCampDayStatsFromTrackStats(
            await getCampTrackStats(trackGPX)
          );

          nextTracks.push({
            _id: existingTrack?._id ?? new Types.ObjectId(),
            title,
            description,
            trackGPX,
            images,
            distance: trackStats.distance,
            ascent: trackStats.ascent,
          });
        }

        const existingCity = getCampDayCityInfo(existing?.cityInfo);
        const city =
          sameCityForAllDays && index > 0 ? null : getCampDayCityInfo(day.cityInfo);
        let nextCityInfo: TCampCityInfo | null = null;

        if (city) {
          const cityLabel = `День ${index + 1}, город`;
          const name = validateText(
            city.name ?? '',
            `Название ${cityLabel.toLowerCase()}`,
            1,
            160
          );
          const description = (city.description ?? '').trim();

          if (description.length > 10000) {
            throw new ErrorCustom(
              `${cityLabel}: описание не должно превышать 10000 символов.`,
              400
            );
          }

          const inputAttractions: TCampAttractionForm[] = Array.isArray(city.attractions)
            ? city.attractions
            : [];
          const attractions: TCampCityInfo['attractions'] = [];

          for (const [attractionIndex, attraction] of inputAttractions.entries()) {
            const attractionLabel = `${cityLabel.toLowerCase()}, достопримечательность ${attractionIndex + 1}`;
            const attractionTitle = validateText(
              attraction.title ?? '',
              `Название ${attractionLabel}`,
              1,
              200
            );
            const attractionDescription = (attraction.description ?? '').trim();

            if (attractionDescription.length > 5000) {
              throw new ErrorCustom(
                `${attractionLabel}: описание не должно превышать 5000 символов.`,
                400
              );
            }

            let imageUrl = (attraction.imageUrl ?? '').trim() || null;
            const imageTicket = (attraction.imageTicket ?? '').trim();

            if (imageTicket) {
              imageUrl = await promoteImage(
                imageTicket,
                `${attractionLabel}, изображение`
              );
            }

            attractions.push({
              title: attractionTitle,
              description: attractionDescription,
              imageUrl,
              locationData: parseTrailLocationData(attraction.locationData) ?? null,
            });
          }

          const cityData = parseCityData(city.cityData) ?? existingCity?.cityData ?? null;

          if (!cityData) {
            throw new ErrorCustom(`${cityLabel}: выберите город из списка.`, 400);
          }

          let cityPhoto = (city.photoUrl ?? '').trim() || existingCity?.photoUrl || null;
          const cityPhotoTicket = (city.photoTicket ?? '').trim();

          if (cityPhotoTicket) {
            cityPhoto = await promoteImage(cityPhotoTicket, `${cityLabel}, фото города`);
          }

          nextCityInfo = {
            name,
            cityData,
            description,
            attractions,
            photoUrl: cityPhoto || null,
          };
        }
        if (sameCityForAllDays) {
          if (index === 0) {
            sharedCityInfo = nextCityInfo;
          } else {
            nextCityInfo = sharedCityInfo;
          }
        }

        const shouldUseSharedOvernight = sameOvernightForAllDays && index > 0;
        const inputOvernight: TCampOvernightForm | null = shouldUseSharedOvernight
          ? null
          : day.overnight ?? null;
        let nextOvernight: TCampOvernightRecord | null = null;

        if (inputOvernight) {
          const overnightDescription = (inputOvernight.description ?? '').trim();

          if (overnightDescription.length > 5000) {
            throw new ErrorCustom(
              `${dayLabel}: описание ночёвки не должно превышать 5000 символов.`,
              400
            );
          }

          const oldOptionsById = new Map(
            (existing?.overnight?.options ?? []).map((option) => [
              option._id.toString(),
              option,
            ])
          );
          const usedOptionIds = new Set<string>();
          const inputOptions = Array.isArray(inputOvernight.options)
            ? inputOvernight.options
            : [];
          const options: TCampOvernightOption[] = [];

          for (const [optionIndex, option] of inputOptions.entries()) {
            const optionLabel = `День ${index + 1}, ночёвка ${optionIndex + 1}`;
            const originalId = (option.originalId ?? '').trim();
            let oldOption: TCampOvernightOption | undefined;

            if (originalId) {
              if (usedOptionIds.has(originalId)) {
                throw new ErrorCustom(`${optionLabel}: вариант указан несколько раз.`, 400);
              }

              oldOption = oldOptionsById.get(originalId);

              if (!oldOption) {
                throw new ErrorCustom(
                  `${optionLabel}: исходный вариант не найден. Обновите страницу и повторите попытку.`,
                  409
                );
              }

              usedOptionIds.add(originalId);
            }

            const type = CAMP_OVERNIGHT_OPTION_TYPES.find((value) => value === option.type);

            if (!type) {
              throw new ErrorCustom(`${optionLabel}: некорректный тип ночёвки.`, 400);
            }

            const title = validateText(
              option.title ?? '',
              `Название ${optionLabel.toLowerCase()}`,
              1,
              200
            );
            const description = (option.description ?? '').trim();

            if (description.length > 5000) {
              throw new ErrorCustom(
                `${optionLabel}: описание не должно превышать 5000 символов.`,
                400
              );
            }

            const parsedLocationData = parseTrailLocationData(option.locationData);
            const locationData =
              parsedLocationData === undefined
                ? oldOption?.locationData ?? null
                : parsedLocationData;

            if (!locationData?.city || !locationData.point) {
              throw new ErrorCustom(`${optionLabel}: выберите точку на карте.`, 400);
            }

            let optionPhoto =
              (option.photoUrl ?? '').trim() || oldOption?.photoUrl || null;
            const optionPhotoTicket = (option.photoTicket ?? '').trim();

            if (optionPhotoTicket) {
              optionPhoto = await promoteImage(
                optionPhotoTicket,
                `${optionLabel}, фотография`
              );
            }

            options.push({
              _id: oldOption?._id ?? new Types.ObjectId(),
              type,
              title,
              description,
              address: (option.address ?? '').trim(),
              locationData,
              website: (option.website ?? '').trim() || null,
              phone: (option.phone ?? '').trim() || null,
              bookingUrl: (option.bookingUrl ?? '').trim() || null,
              price: parseOptionalNumber(
                option.price ?? '',
                `Стоимость ${optionLabel.toLowerCase()}`
              ),
              photoUrl: optionPhoto || null,
              amenities: splitTags(option.amenities ?? ''),
              isRecommended: Boolean(option.isRecommended),
            });
          }

          nextOvernight = {
            _id: existing?.overnight?._id ?? new Types.ObjectId(),
            description: overnightDescription,
            options,
          };
        }
        if (shouldUseSharedOvernight && sharedOvernight) {
          nextOvernight = {
            _id: existing?.overnight?._id ?? new Types.ObjectId(),
            description: sharedOvernight.description,
            options: sharedOvernight.options.map((option) => ({
              ...option,
              _id: new Types.ObjectId(),
            })),
          };
        }
        if (sameOvernightForAllDays && index === 0) {
          sharedOvernight = nextOvernight;
        }

        const base: TCampProgramDay = existing ?? {
          dayNumber: index + 1,
          date,
          title,
          description,
          culturalProgram: '',
          tracks: [],
          overnight: null,
          cityInfo: null,
        };

        nextProgram.push({
          ...base,
          dayNumber: index + 1,
          date,
          title,
          description,
          culturalProgram,
          tracks: nextTracks,
          cityInfo: nextCityInfo,
          overnight: nextOvernight,
        });
      }

      await Promise.all(
        nextProgram.flatMap((day) =>
          day.overnight
            ? [
                CampOvernightModel.updateOne(
                  { _id: day.overnight._id },
                  {
                    $set: {
                      description: day.overnight.description,
                      options: day.overnight.options,
                    },
                  },
                  { upsert: true, runValidators: true, setDefaultsOnInsert: true }
                ),
              ]
            : []
        )
      );

      const nextProgramRecords: TCampProgramDayRecord[] = nextProgram.map((day) => ({
        ...day,
        overnight: day.overnight?._id ?? null,
      }));

      await CampModel.updateOne(
        { _id: campDB._id },
        { $set: { program: nextProgramRecords } },
        { runValidators: true }
      );

      const nextOvernightIds = new Set(
        nextProgram
          .map((day) => day.overnight?._id.toString())
          .filter((id): id is string => Boolean(id))
      );
      await this.deleteUnusedOvernights(
        oldOvernightIds.filter((id) => !nextOvernightIds.has(id.toString()))
      );

      if (temporaryKeys.length > 0 && cloud) {
        await Promise.all(
          temporaryKeys.map((prefix) => cloud!.deleteFile({ prefix }))
        );
      }

      const campImagePrefix = getFileFinalPrefix('image', 'camp');
      if (campImagePrefix) {
        const currentImageUrls = new Set<string>();

        for (const day of nextProgram) {
          const city = getCampDayCityInfo(day.cityInfo);

          if (city) {
            if (city.photoUrl) {
              currentImageUrls.add(city.photoUrl);
            }
            city.attractions.forEach((attraction) => {
              if (attraction.imageUrl) {
                currentImageUrls.add(attraction.imageUrl);
              }
            });
          }
          day.tracks.forEach((track) => {
            (track.images ?? []).forEach((url) => {
              if (url) {
                currentImageUrls.add(url);
              }
            });
          });
          day.overnight?.options.forEach((option) => {
            if (option.photoUrl) {
              currentImageUrls.add(option.photoUrl);
            }
          });
        }

        const obsoleteUrls = [...oldImageUrls].filter(
          (url) => !currentImageUrls.has(url) && url.includes(campImagePrefix)
        );

        if (obsoleteUrls.length > 0) {
          cloud ??= new Cloud();
          await Promise.all(
            obsoleteUrls.map((url) =>
              cloud!.deleteFile({ prefix: url.replace(fileNameFormUrl, '$1') })
            )
          );
        }
      }

      return {
        data: nextProgram.map(dtoCampProgramDayForEdit),
        ok: true,
        message: 'Программа дней сохранена.',
      };
    } catch (error) {
      if (promotedKeys.length > 0 || temporaryKeys.length > 0) {
        const cleanupCloud = cloud ?? new Cloud();
        await Promise.all(
          [...promotedKeys, ...temporaryKeys].map((prefix) =>
            cleanupCloud.deleteFile({ prefix })
          )
        );
      }
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Сохраняет правовые документы сбора.
   */
  public async putLegalDocuments({
    urlSlug,
    organizerId,
    documents,
  }: {
    urlSlug: string;
    organizerId: string;
    documents: TCampLegalDocumentForm[];
  }): Promise<ServerResponse<TCampLegalDocumentForm[] | null>> {
    try {
      const campRecord = await CampModel.findOne({
        urlSlug,
        organizer: organizerId,
      }).lean<TCampRecord>();

      if (!campRecord) {
        throw new ErrorCustom('Сбор не найден или у вас нет доступа к нему.', 404);
      }
      const campDB = await this.hydrateCamp(campRecord);
      const oldLegalDocumentIds = campRecord.legalDocuments ?? [];
      if (!Array.isArray(documents)) {
        throw new ErrorCustom('Некорректный формат правовых документов.', 400);
      }
      if (documents.length > 50) {
        throw new ErrorCustom('К сбору можно привязать не более 50 документов.', 400);
      }

      const oldDocumentsById = new Map(
        campDB.legalDocuments.map((document) => [document._id.toString(), document])
      );
      const usedDocumentIds = new Set<string>();
      const nextDocuments: TCampLegalDocument[] = documents.map((document, index) => {
        const label = `Документ ${index + 1}`;
        const originalId = (document.originalId ?? '').trim();
        let oldDocument: TCampLegalDocument | undefined;

        if (originalId) {
          if (usedDocumentIds.has(originalId)) {
            throw new ErrorCustom(`${label}: документ указан несколько раз.`, 400);
          }

          oldDocument = oldDocumentsById.get(originalId);

          if (!oldDocument) {
            throw new ErrorCustom(
              `${label}: исходный документ не найден. Обновите страницу и повторите попытку.`,
              409
            );
          }

          usedDocumentIds.add(originalId);
        }

        const type = CAMP_LEGAL_DOCUMENT_TYPES.find((value) => value === document.type);

        if (!type) {
          throw new ErrorCustom(`${label}: некорректный тип документа.`, 400);
        }

        const title = validateText(
          document.title ?? '',
          `Название ${label.toLowerCase()}`,
          1,
          200
        );
        const url = (document.url ?? '').trim();

        if (!url) {
          throw new ErrorCustom(`${label}: укажите ссылку на документ.`, 400);
        }
        if (url.length > 1000) {
          throw new ErrorCustom(`${label}: ссылка не должна превышать 1000 символов.`, 400);
        }

        const description = (document.description ?? '').trim();

        if (description.length > 5000) {
          throw new ErrorCustom(
            `${label}: описание не должно превышать 5000 символов.`,
            400
          );
        }

        return {
          _id: oldDocument?._id ?? new Types.ObjectId(),
          type,
          title,
          url,
          description,
          version: (document.version ?? '').trim() || null,
          isRequired: Boolean(document.isRequired),
        };
      });

      await Promise.all(
        nextDocuments.map((document) => {
          const { _id, ...data } = document;

          return CampLegalDocumentModel.updateOne(
            { _id },
            { $set: data },
            { upsert: true, runValidators: true, setDefaultsOnInsert: true }
          );
        })
      );

      const nextDocumentIds = nextDocuments.map((document) => document._id);

      await CampModel.updateOne(
        { _id: campDB._id },
        { $set: { legalDocuments: nextDocumentIds } },
        { runValidators: true }
      );

      const nextDocumentIdSet = new Set(nextDocumentIds.map((id) => id.toString()));
      await this.deleteUnusedLegalDocuments(
        oldLegalDocumentIds.filter((id) => !nextDocumentIdSet.has(id.toString()))
      );

      return {
        data: nextDocuments.map(dtoCampLegalDocumentForEdit),
        ok: true,
        message: 'Правовые документы сохранены.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Подставляет ночёвки и правовые документы из отдельных коллекций.
   */
  private async hydrateCamps(camps: TCampRecord[]): Promise<THydratedCamp[]> {
    if (camps.length === 0) {
      return [];
    }

    const overnightIds = uniqueObjectIds(
      camps
        .flatMap((camp) => camp.program.map((day) => day.overnight))
        .filter((id): id is Types.ObjectId => Boolean(id))
    );
    const legalDocumentIds = uniqueObjectIds(
      camps.flatMap((camp) => camp.legalDocuments ?? [])
    );

    const [overnightsDB, legalDocumentsDB] = await Promise.all([
      CampOvernightModel.find({ _id: { $in: overnightIds } }).lean<
        TCampOvernightRecord[]
      >(),
      CampLegalDocumentModel.find({ _id: { $in: legalDocumentIds } }).lean<
        TCampLegalDocument[]
      >(),
    ]);

    const overnightById = new Map(
      overnightsDB.map((overnight) => [overnight._id.toString(), overnight])
    );
    const legalDocumentById = new Map(
      legalDocumentsDB.map((document) => [document._id.toString(), document])
    );

    return camps.map((camp) => ({
      ...camp,
      legalDocuments: (camp.legalDocuments ?? []).flatMap((id) => {
        const document = legalDocumentById.get(id.toString());
        return document ? [document] : [];
      }),
      program: camp.program.map((day) => ({
        ...day,
        overnight: day.overnight
          ? overnightById.get(day.overnight.toString()) ?? null
          : null,
      })),
    }));
  }

  /**
   * Подставляет ночёвки и правовые документы для одного сбора.
   */
  private async hydrateCamp(camp: TCampRecord): Promise<THydratedCamp> {
    const [hydrated] = await this.hydrateCamps([camp]);

    if (!hydrated) {
      throw new ErrorCustom('Не удалось подготовить сбор.', 500);
    }

    return hydrated;
  }

  /**
   * Удаляет ночёвки, на которые больше не ссылается ни один сбор.
   */
  private async deleteUnusedOvernights(ids: Types.ObjectId[]): Promise<void> {
    await Promise.all(
      ids.map(async (id) => {
        const isUsed = await CampModel.exists({ 'program.overnight': id });

        if (!isUsed) {
          await CampOvernightModel.deleteOne({ _id: id });
        }
      })
    );
  }

  /**
   * Удаляет правовые документы, на которые больше не ссылается ни один сбор.
   */
  private async deleteUnusedLegalDocuments(ids: Types.ObjectId[]): Promise<void> {
    await Promise.all(
      ids.map(async (id) => {
        const isUsed = await CampModel.exists({ legalDocuments: id });

        if (!isUsed) {
          await CampLegalDocumentModel.deleteOne({ _id: id });
        }
      })
    );
  }

  /**
   * Собирает публичные представления сборов с контактами связанных сущностей.
   */
  private async buildPublicCamps(camps: TCamp[]): Promise<TCampPublic[]> {
    if (camps.length === 0) {
      return [];
    }

    const organizerIds = uniqueObjectIds(camps.map((camp) => camp.organizer));
    const trainerIds = uniqueObjectIds(
      camps.flatMap((camp) => camp.trainers ?? [])
    );
    const transferIds = uniqueObjectIds(
      camps.flatMap((camp) => camp.transfers ?? [])
    );

    const [organizersDB, trainersDB, transfersDB, registrationCounts] =
      await Promise.all([
        CampOrganizerModel.find(
          { _id: { $in: organizerIds } },
          {
            name: 1,
            urlSlug: 1,
            logoUrl: 1,
            contactInfo: 1,
            creator: 1,
            moderators: 1,
          }
        ).lean<TCampOrganizerPublic[]>(),
        User.find(
          { _id: { $in: trainerIds }, isDeleted: { $ne: true } },
          {
            id: 1,
            'person.firstName': 1,
            'person.lastName': 1,
            'person.patronymic': 1,
            image: 1,
            imageFromProvider: 1,
            'provider.image': 1,
            phone: 1,
            email: 1,
            'social.telegram': 1,
            'social.vk': 1,
            'preferences.showPatronymic': 1,
            'preferences.privacy.showPhone': 1,
            'preferences.privacy.showEmail': 1,
          }
        ).lean<TTrainerUserPublic[]>(),
        TransferModel.find({
          _id: { $in: transferIds },
          isActive: { $ne: false },
        }).lean<TTransfer[]>(),
        CampRegistrationModel.aggregate<{ _id: Types.ObjectId; count: number }>([
          {
            $match: {
              camp: { $in: camps.map((camp) => camp._id) },
              status: 'registered',
            },
          },
          { $group: { _id: '$camp', count: { $sum: 1 } } },
        ]),
      ]);

    const organizerById = new Map(
      organizersDB.map((organizer) => [organizer._id.toString(), organizer])
    );
    const trainerById = new Map(
      trainersDB.map((trainer) => [trainer._id.toString(), trainer])
    );
    const transferById = new Map(
      transfersDB.map((transfer) => [transfer._id.toString(), transfer])
    );
    const registeredByCamp = new Map(
      registrationCounts.map((item) => [item._id.toString(), item.count])
    );

    return camps.map((camp) => {
      const organizerDB = organizerById.get(camp.organizer.toString());
      const organizerName = organizerDB?.name ?? 'Организатор сбора';
      const organizerContact: TCampContactView = {
        name: organizerName,
        phone: organizerDB?.contactInfo?.phone ?? null,
        email: organizerDB?.contactInfo?.email ?? null,
        telegram: organizerDB?.contactInfo?.socialMedia?.telegram ?? null,
        vk: organizerDB?.contactInfo?.socialMedia?.vk ?? null,
        website: organizerDB?.contactInfo?.website ?? null,
        image: organizerDB?.logoUrl ?? null,
      };
      const trainerContacts = (camp.trainers ?? [])
        .map((id) => trainerById.get(id.toString()))
        .filter((trainer): trainer is TTrainerUserPublic => Boolean(trainer))
        .map(toTrainerContact);
      const transferContacts: TCampTransferView[] = (camp.transfers ?? [])
        .map((id) => transferById.get(id.toString()))
        .filter((transfer): transfer is TTransfer => Boolean(transfer))
        .map(toTransferContact);

      for (const manualTransfer of camp.manualTransfers ?? []) {
        transferContacts.push(toManualTransferContact(manualTransfer));
      }

      const moderatorIds = [
        organizerDB?.creator,
        ...(organizerDB?.moderators ?? []),
      ].flatMap((id) => (id ? [id.toString()] : []));

      return {
        ...camp,
        isCommercial: camp.isCommercial ?? false,
        organizerName,
        organizerUrlSlug: organizerDB?.urlSlug ?? '',
        organizerContact,
        trainerContacts,
        transferContacts,
        moderatorIds,
        registeredParticipantsCount:
          registeredByCamp.get(camp._id.toString()) ?? 0,
      };
    });
  }

  /**
   * Собирает публичное представление одного сбора.
   */
  private async buildPublicCamp(camp: TCamp): Promise<TCampPublic> {
    const [publicCamp] = await this.buildPublicCamps([camp]);

    if (!publicCamp) {
      throw new ErrorCustom('Не удалось подготовить публичные данные сбора.', 500);
    }

    return publicCamp;
  }

  /**
   * Преобразует значения формы в поля документа сбора.
   */
  private normalizeForm(data: TCampFormValues, legacyMeetingPlace: string | null = null) {
    const name = validateText(data.name, 'Название', 2, 200);
    const shortDescription = validateText(
      data.shortDescription,
      'Краткое описание',
      5,
      500
    );
    const description = validateText(data.description, 'Описание', 10, 30000);
    const status = CAMP_STATUS_VALUES.find(
      (value) => value === (data.status || 'draft')
    );

    if (!status) {
      throw new ErrorCustom('Некорректный статус сбора.', 400);
    }
    const selectedBikeTypes = Array.isArray(data.bikeTypes)
      ? [...new Set(data.bikeTypes)]
      : [];

    if (selectedBikeTypes.length === 0) {
      throw new ErrorCustom('Выберите хотя бы один тип велосипеда.', 400);
    }
    if (selectedBikeTypes.some((bikeType) => !bikeTypesMap.has(bikeType))) {
      throw new ErrorCustom('Некорректный тип велосипеда.', 400);
    }

    const startDate = parseDate(data.startDate, 'Дата начала', true)!;
    const endDate = parseDate(data.endDate, 'Дата окончания', true)!;
    const registrationDeadline = parseDate(
      data.registrationDeadline,
      'Дедлайн регистрации',
      false
    );

    if (endDate < startDate) {
      throw new ErrorCustom('Дата окончания не может быть раньше даты начала.', 400);
    }
    if (registrationDeadline && registrationDeadline > endDate) {
      throw new ErrorCustom('Дедлайн регистрации не может быть позже окончания сбора.', 400);
    }

    const minParticipants = parseOptionalNumber(
      data.minParticipants,
      'Минимум участников',
      { integer: true }
    );
    const maxParticipants = parseOptionalNumber(
      data.maxParticipants,
      'Максимум участников',
      { integer: true }
    );

    if (minParticipants !== null && minParticipants < 1) {
      throw new ErrorCustom('Минимум участников должен быть не меньше 1.', 400);
    }
    if (maxParticipants !== null && maxParticipants < 1) {
      throw new ErrorCustom('Максимум участников должен быть не меньше 1.', 400);
    }
    if (
      minParticipants !== null &&
      maxParticipants !== null &&
      minParticipants > maxParticipants
    ) {
      throw new ErrorCustom('Максимум участников не может быть меньше минимума.', 400);
    }

    const isCommercial = data.isCommercial === true;
    const price = isCommercial
      ? parseNumber(data.price, 'Стоимость', { defaultValue: 0 })
      : 0;
    const prepayment = isCommercial
      ? parseNumber(data.prepayment, 'Предоплата', { defaultValue: 0 })
      : 0;

    if (isCommercial && price <= 0) {
      throw new ErrorCustom('Стоимость коммерческого сбора должна быть больше 0.', 400);
    }

    if (prepayment > price) {
      throw new ErrorCustom('Предоплата не может быть больше стоимости.', 400);
    }

    const difficultyLevel = data.difficultyLevel.trim() || 'Лёгкий';
    const meetingPlace = data.meetingPlace.trim();
    const parsedMeetingPlaceData = parseTrailLocationData(data.meetingPlaceData);
    const meetingPlacePrecision = CAMP_PLACE_PRECISION_VALUES.find(
      (value) => value === data.meetingPlacePrecision
    );

    if (!meetingPlacePrecision) {
      throw new ErrorCustom('Некорректная точность места встречи.', 400);
    }

    const isLegacyMeetingPlace =
      Boolean(meetingPlace) &&
      meetingPlace === (legacyMeetingPlace ?? '').trim() &&
      !parsedMeetingPlaceData?.city;

    if (meetingPlace && !parsedMeetingPlaceData?.city && !isLegacyMeetingPlace) {
      throw new ErrorCustom(
        'Выберите место встречи из списка или укажите точку на карте.',
        400
      );
    }
    if (
      meetingPlace &&
      parsedMeetingPlaceData?.city &&
      meetingPlacePrecision === 'point' &&
      !parsedMeetingPlaceData.point
    ) {
      throw new ErrorCustom('Укажите точку места встречи на карте.', 400);
    }

    return {
      name,
      shortDescription,
      description,
      status,
      isCommercial,
      sameCityForAllDays: Boolean(data.sameCityForAllDays),
      sameOvernightForAllDays: Boolean(data.sameOvernightForAllDays),
      startDate,
      endDate,
      registrationDeadline,
      registrationEnabled: Boolean(data.registrationEnabled),
      requiresApproval: Boolean(data.requiresApproval),
      minParticipants,
      maxParticipants,
      price,
      prepayment,
      priceIncludes: isCommercial ? splitLines(data.priceIncludes) : [],
      priceExcludes: isCommercial ? splitLines(data.priceExcludes) : [],
      meetingPlace: meetingPlace || null,
      meetingPlaceData: parsedMeetingPlaceData?.city
        ? { ...parsedMeetingPlaceData, precision: meetingPlacePrecision }
        : null,
      bikeTypes: selectedBikeTypes,
      difficultyLevel,
      posterUrl: data.posterUrl.trim() || null,
      gallery: (Array.isArray(data.gallery) ? data.gallery : [])
        .filter((item) => item && !item.ticket && item.url.trim())
        .map((item) => item.url.trim()),
    };
  }

  /**
   * Удаляет сбор организатора вместе с регистрациями и загруженными файлами.
   */
  public async delete({
    urlSlug,
    organizerId,
  }: {
    urlSlug: string;
    organizerId: string;
  }): Promise<ServerResponse<null>> {
    try {
      const campRecord = await CampModel.findOne({
        urlSlug,
        organizer: organizerId,
      }).lean<TCampRecord>();

      if (!campRecord) {
        throw new ErrorCustom('Сбор не найден или у вас нет доступа к нему.', 404);
      }
      const campDB = await this.hydrateCamp(campRecord);
      const overnightIds = campRecord.program
        .map((day) => day.overnight)
        .filter((id): id is Types.ObjectId => Boolean(id));
      const legalDocumentIds = campRecord.legalDocuments ?? [];

      const deletedCamp = await CampModel.deleteOne({ _id: campDB._id });

      if (!deletedCamp.acknowledged || deletedCamp.deletedCount === 0) {
        throw new ErrorCustom('Не удалось удалить сбор из БД.', 500);
      }

      await CampRegistrationModel.deleteMany({ camp: campDB._id });
      await Promise.all([
        this.deleteUnusedOvernights(overnightIds),
        this.deleteUnusedLegalDocuments(legalDocumentIds),
      ]);

      const prefixes = new Set<string>();
      const addFile = (url: string | null | undefined) => {
        if (!url) {
          return;
        }

        const match = fileNameFormUrl.exec(url);
        if (match?.[1]) {
          prefixes.add(match[1]);
        }
      };

      addFile(campDB.posterUrl);
      for (const url of campDB.gallery ?? []) {
        addFile(url);
      }

      for (const day of campDB.program ?? []) {
        for (const track of day.tracks ?? []) {
          addFile(track.trackGPX);
          for (const image of track.images ?? []) {
            addFile(image);
          }
        }

        const city = getCampDayCityInfo(day.cityInfo);
        if (city) {
          addFile(city.photoUrl);
          for (const attraction of city.attractions ?? []) {
            addFile(attraction.imageUrl);
          }
        }

        for (const option of day.overnight?.options ?? []) {
          addFile(option.photoUrl);
        }
      }

      if (prefixes.size > 0) {
        try {
          const cloud = new Cloud();
          await Promise.all([...prefixes].map((prefix) => cloud.deleteFile({ prefix })));
        } catch (error) {
          this.errorLogger(error);
        }
      }

      return {
        data: null,
        ok: true,
        message: `Сбор «${campDB.name}» удалён.`,
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Формирует уникальный urlSlug по названию сбора.
   */
  private async generateUniqueUrlSlug(name: string): Promise<string> {
    const base = slugify(name, { lower: true, strict: true }).slice(0, 96) || 'camp';
    let urlSlug = base;
    let suffix = 2;

    while (await CampModel.exists({ urlSlug })) {
      urlSlug = `${base}-${suffix}`;
      suffix += 1;
    }

    return urlSlug;
  }
}
