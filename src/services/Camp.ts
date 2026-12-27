import slugify from 'slugify';

import { CAMP_STATUS_VALUES } from '@/constants/camps';
import { bikeTypesMap } from '@/constants/trail';
import { CampModel } from '@/database/mongodb/Models/Camp';
import { dtoCampForEdit, dtoCampListItem } from '@/dto/camp';
import { errorLogger } from '@/errors/error';
import { ErrorCustom } from './Error';
import { handlerErrorDB } from './mongodb/error';
import type { TCamp } from '@/types/camp';
import type { TCampFormValues, TDtoCampForEdit, TDtoCampListItem } from '@/types/camp-form';
import type { ServerResponse } from '@/types/index.interface';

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
        .lean<TCamp[]>();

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
      const campDB = await CampModel.findOne({ urlSlug, organizer: organizerId }).lean<TCamp>();

      if (!campDB) {
        throw new ErrorCustom('Сбор не найден или у вас нет доступа к нему.', 404);
      }

      return {
        data: dtoCampForEdit(campDB),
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
    authorId,
  }: {
    data: TCampFormValues;
    organizerId: string;
    authorId: string;
  }): Promise<ServerResponse<{ _id: string; urlSlug: string } | null>> {
    try {
      const normalized = this.normalizeForm(data);
      const urlSlug = await this.generateUniqueUrlSlug(normalized.name);
      const campDB = await CampModel.create({
        ...normalized,
        urlSlug,
        organizer: organizerId,
        author: authorId,
        publishedAt: normalized.status === 'published' ? new Date() : null,
      });

      return {
        data: { _id: campDB._id.toString(), urlSlug: campDB.urlSlug },
        ok: true,
        message: 'Сбор создан.',
      };
    } catch (error) {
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
    data,
  }: {
    urlSlug: string;
    organizerId: string;
    data: TCampFormValues;
  }): Promise<ServerResponse<TDtoCampForEdit | null>> {
    try {
      const campDB = await CampModel.findOne({ urlSlug, organizer: organizerId }).lean<TCamp>();

      if (!campDB) {
        throw new ErrorCustom('Сбор не найден или у вас нет доступа к нему.', 404);
      }

      const normalized = this.normalizeForm(data);
      const updatedCamp = await CampModel.findOneAndUpdate(
        { _id: campDB._id },
        {
          $set: {
            ...normalized,
            publishedAt:
              normalized.status === 'published'
                ? campDB.publishedAt ?? new Date()
                : null,
          },
        },
        { new: true, runValidators: true }
      ).lean<TCamp>();

      if (!updatedCamp) {
        throw new ErrorCustom('Не удалось обновить сбор.', 500);
      }

      return {
        data: dtoCampForEdit(updatedCamp),
        ok: true,
        message: 'Сбор сохранён.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Преобразует значения формы в поля документа сбора.
   */
  private normalizeForm(data: TCampFormValues) {
    const name = validateText(data.name, 'Название', 2, 200);
    const shortDescription = validateText(
      data.shortDescription,
      'Краткое описание',
      5,
      500
    );
    const description = validateText(data.description, 'Описание', 10, 30000);
    const status = CAMP_STATUS_VALUES.find((value) => value === data.status);

    if (!status) {
      throw new ErrorCustom('Некорректный статус сбора.', 400);
    }
    if (!bikeTypesMap.has(data.bikeType)) {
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

    const price = parseNumber(data.price, 'Стоимость', { defaultValue: 0 });
    const prepayment = parseNumber(data.prepayment, 'Предоплата', { defaultValue: 0 });

    if (prepayment > price) {
      throw new ErrorCustom('Предоплата не может быть больше стоимости.', 400);
    }

    const difficultyLevel = data.difficultyLevel.trim() || 'Лёгкий';

    return {
      name,
      shortDescription,
      description,
      status,
      startDate,
      endDate,
      registrationDeadline,
      registrationEnabled: Boolean(data.registrationEnabled),
      requiresApproval: Boolean(data.requiresApproval),
      minParticipants,
      maxParticipants,
      price,
      prepayment,
      priceIncludes: splitLines(data.priceIncludes),
      priceExcludes: splitLines(data.priceExcludes),
      location: data.location.trim(),
      meetingPlace: data.meetingPlace.trim() || null,
      bikeType: data.bikeType,
      difficultyLevel,
      posterUrl: data.posterUrl.trim() || null,
      gallery: splitLines(data.gallery),
      tags: splitTags(data.tags),
    };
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
