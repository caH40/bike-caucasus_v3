import { CampModel } from '@/database/mongodb/Models/Camp';
import { CampRegistrationModel } from '@/database/mongodb/Models/CampRegistration';
import {
  dtoCampParticipant,
  dtoCampRegistration,
  type TPopulatedPublicCampRegistration,
} from '@/dto/camp-registration';
import { errorLogger } from '@/errors/error';
import { ErrorCustom } from './Error';
import { handlerErrorDB } from './mongodb/error';
import type { TCamp } from '@/types/camp';
import type {
  TCampRegistration,
  TCampRegistrationActionResult,
  TCampRegistrationBlockReason,
  TCampRegistrationStatus,
  TDtoCampParticipant,
  TDtoCampRegistration,
  TDtoCampRegistrationState,
} from '@/types/camp-registration';
import type { IUserModel } from '@/types/models.interface';
import type { ServerResponse } from '@/types/index.interface';

type TParticipantUser = Pick<
  IUserModel,
  '_id' | 'id' | 'person' | 'email' | 'phone' | 'preferences'
>;

type TPopulatedCampRegistration = Omit<TCampRegistration, 'user'> & {
  user: TParticipantUser | null;
};

const ACTIVE_STATUSES: TCampRegistrationStatus[] = ['registered', 'pending'];

/**
 * Сервис регистрации участников на велосипедные сборы.
 */
export class CampRegistrationService {
  private errorLogger;
  private handlerErrorDB;

  constructor() {
    this.errorLogger = errorLogger;
    this.handlerErrorDB = handlerErrorDB;
  }

  /**
   * Получает состояние регистрации пользователя на опубликованный сбор.
   */
  public async getState({
    urlSlug,
    userId,
  }: {
    urlSlug: string;
    userId: string | null;
  }): Promise<ServerResponse<TDtoCampRegistrationState | null>> {
    try {
      const camp = await CampModel.findOne({ urlSlug, status: 'published' }).lean<TCamp>();

      if (!camp) {
        throw new ErrorCustom('Опубликованный сбор не найден.', 404);
      }

      const participantsCount = await this.getParticipantsCount(camp._id.toString());
      const registration = userId
        ? await CampRegistrationModel.findOne({ camp: camp._id, user: userId }).lean<TCampRegistration>()
        : null;
      const blockReason = this.getBlockReason(camp, participantsCount);

      return {
        data: {
          isAuthenticated: Boolean(userId),
          registrationStatus: registration?.status ?? null,
          participantsCount,
          registrationOpen: blockReason === null,
          blockReason,
        },
        ok: true,
        message: 'Состояние регистрации на сбор.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Регистрирует текущего пользователя на бесплатный опубликованный сбор.
   */
  public async register({
    urlSlug,
    userId,
  }: {
    urlSlug: string;
    userId: string;
  }): Promise<ServerResponse<TCampRegistrationActionResult | null>> {
    try {
      const camp = await CampModel.findOne({ urlSlug, status: 'published' }).lean<TCamp>();

      if (!camp) {
        throw new ErrorCustom('Опубликованный сбор не найден.', 404);
      }

      const participantsCount = await this.getParticipantsCount(camp._id.toString());
      const blockReason = this.getBlockReason(camp, participantsCount);

      if (blockReason) {
        throw new ErrorCustom(this.getBlockMessage(blockReason), blockReason === 'full' ? 409 : 400);
      }

      const nextStatus: TCampRegistrationStatus = camp.requiresApproval
        ? 'pending'
        : 'registered';
      const existing = await CampRegistrationModel.findOne({
        camp: camp._id,
        user: userId,
      }).lean<TCampRegistration>();

      if (existing) {
        if (ACTIVE_STATUSES.includes(existing.status)) {
          return {
            data: {
              status: existing.status,
              paymentStatus: existing.paymentStatus,
              participantsCount,
            },
            ok: true,
            message: 'Вы уже зарегистрированы на этот сбор.',
          };
        }
        if (existing.status === 'rejected') {
          throw new ErrorCustom('Ваша заявка на участие отклонена организатором.', 409);
        }
      }

      const saved = existing
        ? await CampRegistrationModel.findOneAndUpdate(
            { _id: existing._id },
            { $set: { status: nextStatus, paymentStatus: 'free' } },
            { new: true }
          ).lean<TCampRegistration>()
        : await CampRegistrationModel.create({
            camp: camp._id,
            user: userId,
            status: nextStatus,
            paymentStatus: 'free',
          });

      if (!saved) {
        throw new ErrorCustom('Не удалось сохранить регистрацию.', 500);
      }

      return {
        data: {
          status: saved.status,
          paymentStatus: saved.paymentStatus,
          participantsCount: await this.getParticipantsCount(camp._id.toString()),
        },
        ok: true,
        message:
          nextStatus === 'pending'
            ? 'Заявка на участие отправлена. Ожидайте подтверждения организатора.'
            : 'Вы зарегистрированы на сбор.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Отменяет активную регистрацию текущего пользователя.
   */
  public async cancel({
    urlSlug,
    userId,
  }: {
    urlSlug: string;
    userId: string;
  }): Promise<ServerResponse<TCampRegistrationActionResult | null>> {
    try {
      const camp = await CampModel.findOne({ urlSlug }).lean<TCamp>();

      if (!camp) {
        throw new ErrorCustom('Сбор не найден.', 404);
      }

      const registration = await CampRegistrationModel.findOneAndUpdate(
        { camp: camp._id, user: userId, status: { $in: ACTIVE_STATUSES } },
        { $set: { status: 'canceled' } },
        { new: true }
      ).lean<TCampRegistration>();

      if (!registration) {
        throw new ErrorCustom('Активная регистрация на этот сбор не найдена.', 404);
      }

      return {
        data: {
          status: registration.status,
          paymentStatus: registration.paymentStatus,
          participantsCount: await this.getParticipantsCount(camp._id.toString()),
        },
        ok: true,
        message: 'Регистрация на сбор отменена.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Получает участников сбора для организатора.
   */
  public async getManyByCamp({
    urlSlug,
    organizerId,
  }: {
    urlSlug: string;
    organizerId: string;
  }): Promise<ServerResponse<TDtoCampRegistration[] | null>> {
    try {
      const camp = await CampModel.findOne({ urlSlug, organizer: organizerId }).lean<TCamp>();

      if (!camp) {
        throw new ErrorCustom('Сбор не найден или у вас нет доступа к нему.', 404);
      }

      const registrationsDB = await CampRegistrationModel.find({ camp: camp._id })
        .sort({ createdAt: -1 })
        .populate({
          path: 'user',
          select:
            'id person.firstName person.lastName person.patronymic email phone preferences.showPatronymic',
        })
        .lean<TPopulatedCampRegistration[]>();

      return {
        data: registrationsDB.map(dtoCampRegistration),
        ok: true,
        message: 'Участники сбора.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Получает публичный список зарегистрированных участников опубликованного сбора.
   */
  public async getPublicParticipants({
    urlSlug,
  }: {
    urlSlug: string;
  }): Promise<ServerResponse<TDtoCampParticipant[] | null>> {
    try {
      const camp = await CampModel.findOne({ urlSlug, status: 'published' }).lean<TCamp>();

      if (!camp) {
        throw new ErrorCustom('Опубликованный сбор не найден.', 404);
      }

      const registrationsDB = await CampRegistrationModel.find({
        camp: camp._id,
        status: 'registered',
      })
        .sort({ createdAt: 1 })
        .populate({
          path: 'user',
          select:
            'id person.firstName person.lastName person.patronymic preferences.showPatronymic image imageFromProvider provider.image',
        })
        .lean<TPopulatedPublicCampRegistration[]>();

      const participants = registrationsDB
        .map(dtoCampParticipant)
        .filter((participant): participant is TDtoCampParticipant => Boolean(participant));

      return {
        data: participants,
        ok: true,
        message: 'Зарегистрированные участники сбора.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Изменяет статус регистрации участника организатором.
   */
  public async putStatus({
    urlSlug,
    organizerId,
    registrationId,
    status,
  }: {
    urlSlug: string;
    organizerId: string;
    registrationId: string;
    status: TCampRegistrationStatus;
  }): Promise<ServerResponse<{ status: TCampRegistrationStatus } | null>> {
    try {
      if (!['registered', 'rejected', 'canceled'].includes(status)) {
        throw new ErrorCustom('Некорректный статус регистрации.', 400);
      }

      const camp = await CampModel.findOne({ urlSlug, organizer: organizerId }).lean<TCamp>();

      if (!camp) {
        throw new ErrorCustom('Сбор не найден или у вас нет доступа к нему.', 404);
      }

      const existingRegistration = await CampRegistrationModel.findOne({
        _id: registrationId,
        camp: camp._id,
      }).lean<TCampRegistration>();

      if (!existingRegistration) {
        throw new ErrorCustom('Регистрация участника не найдена.', 404);
      }

      if (status === 'registered' && existingRegistration.status !== 'registered') {
        const participantsCount = await this.getParticipantsCount(camp._id.toString());

        if (
          camp.maxParticipants !== null &&
          participantsCount >= camp.maxParticipants
        ) {
          throw new ErrorCustom(
            'Достигнут лимит участников. Нельзя подтвердить заявку.',
            409
          );
        }
      }

      const registration = await CampRegistrationModel.findOneAndUpdate(
        { _id: registrationId, camp: camp._id },
        { $set: { status } },
        { new: true }
      ).lean<TCampRegistration>();

      if (!registration) {
        throw new ErrorCustom('Регистрация участника не найдена.', 404);
      }

      return {
        data: { status: registration.status },
        ok: true,
        message: 'Статус регистрации обновлён.',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  private async getParticipantsCount(campId: string): Promise<number> {
    return CampRegistrationModel.countDocuments({
      camp: campId,
      status: 'registered',
    });
  }

  private getBlockReason(
    camp: TCamp,
    participantsCount: number
  ): TCampRegistrationBlockReason {
    if (!camp.registrationEnabled) {
      return 'disabled';
    }
    if (camp.registrationDeadline && new Date() > camp.registrationDeadline) {
      return 'deadline';
    }
    if (camp.isCommercial && camp.price > 0) {
      return 'paid';
    }
    if (camp.maxParticipants !== null && participantsCount >= camp.maxParticipants) {
      return 'full';
    }

    return null;
  }

  private getBlockMessage(reason: Exclude<TCampRegistrationBlockReason, null>): string {
    switch (reason) {
      case 'disabled':
        return 'Регистрация на этот сбор закрыта.';
      case 'deadline':
        return 'Срок регистрации на сбор истёк.';
      case 'paid':
        return 'Онлайн-оплата пока не подключена. Доступна регистрация только на бесплатные сборы.';
      case 'full':
        return 'Свободных мест на этот сбор больше нет.';
    }
  }
}
