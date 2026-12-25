import { Types } from 'mongoose';

import { CalendarEvent } from '@/database/mongodb/Models/CalendarEvent';
import { Comment } from '@/database/mongodb/Models/Comment';
import { DistanceModel } from '@/database/mongodb/Models/Distance';
import { DistanceResultModel } from '@/database/mongodb/Models/DistanceResult';
import { GeneralClassificationModel } from '@/database/mongodb/Models/GeneralClassification';
import { LogsError } from '@/database/mongodb/Models/LogsError';
import { ModeratorActionLogModel } from '@/database/mongodb/Models/ModeratorActionLog';
import { News } from '@/database/mongodb/Models/News';
import { Organizer } from '@/database/mongodb/Models/Organizer';
import { PasswordReset } from '@/database/mongodb/Models/Password-reset';
import { PaymentNotificationModel } from '@/database/mongodb/Models/PaymentNotification';
import { RaceModel } from '@/database/mongodb/Models/Race';
import { RaceRegistrationModel } from '@/database/mongodb/Models/Registration';
import { ResultRaceModel } from '@/database/mongodb/Models/ResultRace';
import { Role } from '@/database/mongodb/Models/Role';
import { Team } from '@/database/mongodb/Models/Team';
import { Trail } from '@/database/mongodb/Models/Trail';
import { User } from '@/database/mongodb/Models/User';
import { UserConfirm } from '@/database/mongodb/Models/User-confirm';
import { UserPaidServiceAccessModel } from '@/database/mongodb/Models/UserPaidServiceAccess';
import { getAuth, getAuthDatabase } from '@/lib/auth';
import { fileNameFormUrl } from '@/constants/regex';
import { getAuthUserFilter } from '@/libs/utils/auth/username';
import type {
  IUserModel,
} from '@/types/models.interface';
import type {
  TUserDeletionDependency,
  TUserDeletionPreview,
  TUserDeletionResult,
} from '@/types/user-deletion';
import type { ServerResponse } from '@/types/index.interface';
import { Cloud } from './cloud';
import { ErrorCustom } from './Error';
import { handlerErrorDB } from './mongodb/error';
import { errorLogger } from '@/errors/error';
import { ModeratorActionLogService } from './ModerationActionLog';

const DELETED_FIRST_NAME = 'пользователь';
const DELETED_LAST_NAME = 'Удалённый';

type TReferenceCounts = {
  newsAuthor: number;
  newsLikes: number;
  trailAuthor: number;
  trailLikes: number;
  commentAuthor: number;
  commentLikes: number;
  calendarEvents: number;
  organizerCreator: number;
  organizerModerators: number;
  distanceCreator: number;
  raceRegistrations: number;
  raceRegisteredRiders: number;
  raceResultsAsRider: number;
  raceResultsCreator: number;
  generalClassifications: number;
  distanceResults: number;
  teams: number;
  paymentNotifications: number;
  paidServiceAccess: number;
  moderatorLogs: number;
  errorLogs: number;
  passwordResets: number;
  userConfirms: number;
  authUsers: number;
  authAccounts: number;
  authSessions: number;
  authVerifications: number;
};

function getDisplayName(user: Pick<IUserModel, 'person'>): string {
  return [user.person.lastName, user.person.firstName].filter(Boolean).join(' ') || 'Без имени';
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getAuthIdCandidates(authUserId?: string): (string | Types.ObjectId)[] {
  if (!authUserId) {
    return [];
  }

  return Types.ObjectId.isValid(authUserId)
    ? [authUserId, new Types.ObjectId(authUserId)]
    : [authUserId];
}

function toErrorResponse<T>(error: unknown): ServerResponse<T> {
  const response = handlerErrorDB(error);

  return {
    data: null,
    ok: false,
    message: response.message,
    statusCode: response.statusCode,
  };
}

/**
 * Удаление учётной записи администратором с проверкой связанных данных и заменой
 * персональных данных заглушками. Учётная запись пользователя не удаляется физически:
 * сохраняются её _id и публичный id, чтобы не разрушать исторические связи.
 */
export class UserDeletionService {
  /**
   * Проверяет связи пользователя и возвращает план обезличивания до удаления.
   */
  async preview({
    userId,
    adminId,
  }: {
    userId: number;
    adminId: number;
  }): Promise<ServerResponse<TUserDeletionPreview>> {
    try {
      const user = await this.findUser(userId);
      const blockers: string[] = [];

      if (user.isDeleted) {
        blockers.push('Учётная запись уже удалена.');
      }
      if (user.id === adminId) {
        blockers.push('Нельзя удалить собственную учётную запись администратора.');
      }
      if (!user.isDeleted) {
        const lastAdminBlocker = await this.getLastAdminBlocker(user);
        if (lastAdminBlocker) {
          blockers.push(lastAdminBlocker);
        }
      }

      return {
        data: await this.buildPreview(user, blockers),
        ok: true,
        message: 'Проверка связанных данных выполнена.',
      };
    } catch (error) {
      await errorLogger(error);
      return toErrorResponse<TUserDeletionPreview>(error);
    }
  }

  /**
   * Проверяет последствия удаления собственного профиля текущим пользователем.
   */
  async previewOwn({
    userId,
  }: {
    userId: number;
  }): Promise<ServerResponse<TUserDeletionPreview>> {
    try {
      const user = await this.findUser(userId);
      const blockers: string[] = [];

      if (user.isDeleted) {
        blockers.push('Учётная запись уже удалена.');
      }
      if (!user.isDeleted) {
        const lastAdminBlocker = await this.getLastAdminBlocker(user);
        if (lastAdminBlocker) {
          blockers.push(lastAdminBlocker);
        }
      }

      const username = await this.getLoginName(user);
      if (!username) {
        blockers.push('Не удалось определить логин для подтверждения. Обновите страницу.');
      }

      return {
        data: await this.buildPreview(user, blockers, username),
        ok: true,
        message: 'Проверка связанных данных выполнена.',
      };
    } catch (error) {
      await errorLogger(error);
      return toErrorResponse<TUserDeletionPreview>(error);
    }
  }

  /**
   * Удаляет способы входа и обезличивает профиль, сохраняя исторические связи.
   */
  async deleteAccount({
    userId,
    adminId,
  }: {
    userId: number;
    adminId: number;
  }): Promise<ServerResponse<TUserDeletionResult>> {
    try {
      const user = await this.findUser(userId);
      const admin = await User.findOne({ id: adminId, isDeleted: { $ne: true } }, { _id: true }).lean<{
        _id: Types.ObjectId;
      }>();

      if (!admin) {
        throw new ErrorCustom('Администратор не найден или его учётная запись удалена.', 403);
      }
      if (user.isDeleted) {
        throw new ErrorCustom('Учётная запись уже удалена.', 409);
      }
      if (user.id === adminId) {
        throw new ErrorCustom('Нельзя удалить собственную учётную запись администратора.', 400);
      }
      await this.assertCanDeleteRole(user);
      const result = await this.performDeletion({
        user,
        actorId: admin._id,
        selfDeletion: false,
      });

      return {
        data: result,
        ok: true,
        message: 'Учётная запись удалена. Персональные данные заменены заглушками.',
      };
    } catch (error) {
      await errorLogger(error);
      return toErrorResponse<TUserDeletionResult>(error);
    }
  }

  /**
   * Удаляет профиль по инициативе самого пользователя после ввода его логина.
   */
  async deleteOwnAccount({
    userId,
    usernameConfirmation,
  }: {
    userId: number;
    usernameConfirmation: string;
  }): Promise<ServerResponse<TUserDeletionResult>> {
    try {
      const user = await this.findUser(userId);

      if (user.isDeleted) {
        throw new ErrorCustom('Учётная запись уже удалена.', 409);
      }

      await this.assertCanDeleteRole(user);

      const username = await this.getLoginName(user);
      if (!username) {
        throw new ErrorCustom(
          'Не удалось определить логин для подтверждения. Обновите страницу.',
          400
        );
      }

      const enteredUsername = String(usernameConfirmation ?? '').trim().toLowerCase();
      if (!enteredUsername) {
        throw new ErrorCustom('Введите логин для подтверждения удаления.', 400);
      }
      if (enteredUsername !== username.trim().toLowerCase()) {
        throw new ErrorCustom('Логин не совпадает. Введите свой логин точно как в настройках.', 400);
      }

      const result = await this.performDeletion({
        user,
        actorId: new Types.ObjectId(String(user._id)),
        selfDeletion: true,
      });

      return {
        data: result,
        ok: true,
        message: 'Профиль удалён. Сессия завершена.',
      };
    } catch (error) {
      await errorLogger(error);
      return toErrorResponse<TUserDeletionResult>(error);
    }
  }

  private async buildPreview(
    user: IUserModel,
    blockers: string[],
    knownUsername?: string | null
  ): Promise<TUserDeletionPreview> {
    const username =
      knownUsername === undefined ? await this.getLoginName(user) : knownUsername;
    const dependencies = this.toDependencies(await this.countReferences(user));

    return {
      user: {
        id: user.id,
        name: getDisplayName(user),
        email: user.email,
        username,
      },
      dependencies,
      blockers,
      canDelete: blockers.length === 0,
    };
  }

  private async getLastAdminBlocker(user: IUserModel): Promise<string | null> {
    const role = await Role.findById(user.role, { name: true }).lean<{
      name: string;
    }>();
    if (role?.name !== 'admin') {
      return null;
    }

    const activeAdmins = await User.countDocuments({
      role: user.role,
      isDeleted: { $ne: true },
    });

    return activeAdmins <= 1 ? 'Нельзя удалить последнего администратора сайта.' : null;
  }

  private async assertCanDeleteRole(user: IUserModel): Promise<void> {
    const blocker = await this.getLastAdminBlocker(user);
    if (blocker) {
      throw new ErrorCustom(blocker, 400);
    }
  }

  private async getLoginName(user: IUserModel): Promise<string | null> {
    if (user.authUserId) {
      const db = await getAuthDatabase();
      const authUser = await db
        .collection('authuser')
        .findOne(getAuthUserFilter(user.authUserId), { projection: { username: 1 } });

      if (typeof authUser?.username === 'string' && authUser.username) {
        return authUser.username;
      }
    }

    return user.credentials?.username ?? null;
  }

  private async performDeletion({
    user,
    actorId,
    selfDeletion,
  }: {
    user: IUserModel;
    actorId: Types.ObjectId;
    selfDeletion: boolean;
  }): Promise<TUserDeletionResult> {
    const basicRole = await Role.findOne({ name: 'user' }, { _id: true }).lean<{
      _id: Types.ObjectId;
    }>();
    if (!basicRole) {
      throw new ErrorCustom('Не найдена роль пользователя user для обезличивания.', 500);
    }

    const targetObjectId = new Types.ObjectId(String(user._id));
    const oldEmail = user.email?.toLowerCase() ?? '';
    const oldUsername = user.credentials?.username?.toLowerCase() ?? '';
    const authIdCandidates = getAuthIdCandidates(user.authUserId);
    const dependencies = await this.countReferences(user);

    // Сначала удаляем входы и сессии, чтобы аккаунт больше нельзя было использовать.
    await this.deleteAuthRecords(user, authIdCandidates);

    if (oldEmail || oldUsername) {
      await this.scrubErrorLogs(oldEmail, oldUsername);
    }
    await this.deleteLegacyAuthTokens(user);
    await this.removeLikes(targetObjectId);
    await this.removeOrganizerModerator(targetObjectId);
    await RaceRegistrationModel.updateMany(
      { rider: targetObjectId },
      { $set: { team: null, teamVariable: null } }
    );
    await this.anonymizeResultProfiles(targetObjectId);
    await ModeratorActionLogModel.updateMany(
      { moderator: targetObjectId },
      { $set: { client: null } }
    );
    await this.deleteAvatar(user);
    await this.anonymizeUser({
      user,
      actorId,
      basicRoleId: basicRole._id,
    });

    await ModeratorActionLogService.create({
      moderator: String(actorId),
      action: 'delete',
      entity: 'user',
      entityIds: [String(user._id)],
      changes: {
        description: selfDeletion
          ? `Пользователь самостоятельно удалил учётную запись с публичным id ${user.id}. Профиль обезличен.`
          : `Удалена учётная запись пользователя с публичным id ${user.id}. Профиль обезличен.`,
        dependencies,
      },
    });

    return { id: user.id, dependencies: this.toDependencies(dependencies) };
  }

  private async findUser(userId: number): Promise<IUserModel> {
    const user = await User.findOne({ id: userId }).lean<IUserModel>();
    if (!user) {
      throw new ErrorCustom('Пользователь не найден.', 404);
    }

    return user;
  }

  private async countReferences(user: IUserModel): Promise<TReferenceCounts> {
    const objectId = user._id;
    const authIdCandidates = getAuthIdCandidates(user.authUserId);
    const email = user.email?.toLowerCase() ?? '';
    const username = user.credentials?.username?.toLowerCase() ?? '';
    const db = User.db;
    const authFilter: any = {
      $or: [
        ...(authIdCandidates.length
          ? [{ _id: { $in: authIdCandidates } }, { userId: { $in: authIdCandidates } }]
          : []),
        ...(email ? [{ email }] : []),
      ],
    };
    const errorLogFilter = {
      $or: [
        ...(email ? [{ email }] : []),
        ...(username ? [{ username }] : []),
      ],
    };
    const tokenFilter = {
      $or: [
        ...(email ? [{ email }] : []),
        { userId: String(user._id) },
        { userId: String(user.id) },
      ],
    };
    const moderationValues = [user.email, username, user.authUserId].filter(
      (value): value is string => Boolean(value)
    );
    const verificationFilter = moderationValues.length
      ? {
          $or: [
            {
              identifier: {
                $regex: moderationValues.map(escapeRegExp).join('|'),
                $options: 'i',
              },
            },
            {
              value: {
                $regex: moderationValues.map(escapeRegExp).join('|'),
                $options: 'i',
              },
            },
          ],
        }
      : null;

    const [
      newsAuthor,
      newsLikes,
      trailAuthor,
      trailLikes,
      commentAuthor,
      commentLikes,
      calendarEvents,
      organizerCreator,
      organizerModerators,
      distanceCreator,
      raceRegistrations,
      raceRegisteredRiders,
      raceResultsAsRider,
      raceResultsCreator,
      generalClassifications,
      distanceResults,
      teams,
      paymentNotifications,
      paidServiceAccess,
      moderatorLogs,
      errorLogs,
      passwordResets,
      userConfirms,
      authUsers,
      authAccounts,
      authSessions,
      authVerifications,
    ] = await Promise.all([
      News.countDocuments({ author: objectId }),
      News.countDocuments({ likedBy: objectId }),
      Trail.countDocuments({ author: objectId }),
      Trail.countDocuments({ likedBy: objectId }),
      Comment.countDocuments({ author: objectId }),
      Comment.countDocuments({ likedBy: objectId }),
      CalendarEvent.countDocuments({ author: objectId }),
      Organizer.countDocuments({ creator: objectId }),
      Organizer.countDocuments({ moderators: objectId }),
      DistanceModel.countDocuments({ creator: objectId }),
      RaceRegistrationModel.countDocuments({ rider: objectId }),
      RaceModel.countDocuments({ registeredRiders: objectId }),
      ResultRaceModel.countDocuments({ rider: objectId }),
      ResultRaceModel.countDocuments({ creator: objectId }),
      GeneralClassificationModel.countDocuments({ rider: objectId }),
      DistanceResultModel.countDocuments({ rider: objectId }),
      Team.countDocuments({ capitan: objectId }),
      PaymentNotificationModel.countDocuments({ user: objectId }),
      UserPaidServiceAccessModel.countDocuments({ user: objectId }),
      ModeratorActionLogModel.countDocuments({ moderator: objectId }),
      errorLogFilter.$or.length
        ? LogsError.countDocuments(errorLogFilter)
        : Promise.resolve(0),
      PasswordReset.countDocuments(tokenFilter),
      UserConfirm.countDocuments(tokenFilter),
      db.collection('authuser').countDocuments(authFilter),
      db.collection('authaccount').countDocuments(authFilter),
      db.collection('authsession').countDocuments(authFilter),
      verificationFilter
        ? db.collection('authverification').countDocuments(verificationFilter)
        : Promise.resolve(0),
    ]);

    return {
      newsAuthor,
      newsLikes,
      trailAuthor,
      trailLikes,
      commentAuthor,
      commentLikes,
      calendarEvents,
      organizerCreator,
      organizerModerators,
      distanceCreator,
      raceRegistrations,
      raceRegisteredRiders,
      raceResultsAsRider,
      raceResultsCreator,
      generalClassifications,
      distanceResults,
      teams,
      paymentNotifications,
      paidServiceAccess,
      moderatorLogs,
      errorLogs,
      passwordResets,
      userConfirms,
      authUsers,
      authAccounts,
      authSessions,
      authVerifications,
    };
  }

  private toDependencies(counts: TReferenceCounts): TUserDeletionDependency[] {
    const definitions: Array<[keyof TReferenceCounts, string, string]> = [
      ['newsAuthor', 'Новости — автор', 'Оставить публикацию; автора заменить на «Удалённый пользователь»'],
      ['newsLikes', 'Новости — отметки «нравится»', 'Убрать отметки и пересчитать счётчик'],
      ['trailAuthor', 'Маршруты — автор', 'Оставить маршрут; автора заменить на «Удалённый пользователь»'],
      ['trailLikes', 'Маршруты — отметки «нравится»', 'Убрать отметки и пересчитать счётчик'],
      ['commentAuthor', 'Комментарии — автор', 'Оставить комментарии; автора заменить на «Удалённый пользователь»'],
      ['commentLikes', 'Комментарии — отметки «нравится»', 'Убрать отметки и пересчитать счётчик'],
      ['calendarEvents', 'События календаря — автор', 'Оставить событие; автора заменить на заглушку'],
      ['organizerCreator', 'Организаторы — создатель', 'Оставить организатора; создателя заменить на заглушку'],
      ['organizerModerators', 'Организаторы — права модератора', 'Исключить пользователя из списка модераторов'],
      ['distanceCreator', 'Дистанции — создатель', 'Оставить дистанцию; создателя заменить на заглушку'],
      ['raceRegistrations', 'Регистрации на заезды', 'Оставить регистрацию; участника и команду заменить на заглушку'],
      ['raceRegisteredRiders', 'Заезды — список зарегистрированных', 'Оставить историческую запись; имя участника заменить на заглушку'],
      ['raceResultsAsRider', 'Результаты заездов — участник', 'Оставить результат; профиль участника обезличить'],
      ['raceResultsCreator', 'Результаты заездов — создатель записи', 'Оставить запись; имя создателя заменить на заглушку'],
      ['generalClassifications', 'Генеральная классификация — участник', 'Оставить классификацию; профиль участника обезличить'],
      ['distanceResults', 'Результаты на дистанции — участник', 'Оставить результат; имя участника заменить на заглушку'],
      ['teams', 'Команды — капитан', 'Оставить команду; капитана заменить на заглушку'],
      ['paymentNotifications', 'Уведомления об оплате', 'Сохранить финансовую запись; имя пользователя заменить на заглушку'],
      ['paidServiceAccess', 'Доступы к платным сервисам', 'Сохранить историю услуг; имя пользователя заменить на заглушку'],
      ['moderatorLogs', 'Журнал действий модераторов', 'Сохранить аудит; имя модератора заменить на заглушку, IP и данные устройства очистить'],
      ['errorLogs', 'Логи ошибок с email/username', 'Удалить найденные записи'],
      ['passwordResets', 'Токены сброса пароля', 'Удалить'],
      ['userConfirms', 'Токены подтверждения email', 'Удалить'],
      ['authUsers', 'Учётные записи Better Auth', 'Удалить'],
      ['authAccounts', 'Привязанные способы входа', 'Удалить'],
      ['authSessions', 'Сессии Better Auth', 'Удалить все сессии пользователя'],
      ['authVerifications', 'Коды подтверждения Better Auth', 'Удалить связанные коды'],
    ];

    return definitions.map(([key, title, action]) => ({
      key,
      title,
      count: counts[key],
      action,
    }));
  }

  private async deleteAuthRecords(
    user: IUserModel,
    authIdCandidates: (string | Types.ObjectId)[]
  ): Promise<void> {
    const db = User.db;
    const authFilter: any = {
      $or: [
        ...(authIdCandidates.length
          ? [{ _id: { $in: authIdCandidates } }, { userId: { $in: authIdCandidates } }]
          : []),
        ...(user.email ? [{ email: user.email.toLowerCase() }] : []),
      ],
    };

    if (!authFilter.$or.length) {
      return;
    }

    const authUser = await db.collection('authuser').findOne(authFilter);
    if (authUser?._id) {
      const auth = await getAuth();
      const ctx = await auth.$context;
      await ctx.internalAdapter.deleteUser(String(authUser._id));
    }

    await Promise.all([
      db.collection('authsession').deleteMany(authFilter),
      db.collection('authaccount').deleteMany(authFilter),
      db.collection('authuser').deleteMany(authFilter),
    ]);
  }

  private async scrubErrorLogs(email: string, username: string): Promise<void> {
    await LogsError.deleteMany({
      $or: [
        ...(email ? [{ email }] : []),
        ...(username ? [{ username }] : []),
      ],
    });
  }

  private async deleteLegacyAuthTokens(user: IUserModel): Promise<void> {
    const email = user.email?.toLowerCase() ?? '';
    const userIds = [String(user._id), String(user.id)];
    const filter = {
      $or: [
        ...(email ? [{ email }] : []),
        { userId: { $in: userIds } },
      ],
    };
    await Promise.all([
      PasswordReset.deleteMany(filter),
      UserConfirm.deleteMany(filter),
    ]);

    if (user.authUserId || email) {
      const values = [email, user.authUserId].filter((value): value is string => Boolean(value));
      const regex = new RegExp(values.map(escapeRegExp).join('|'), 'i');
      await User.db.collection('authverification').deleteMany({
        $or: [{ identifier: regex }, { value: regex }],
      });
    }
  }

  private async removeLikes(userId: Types.ObjectId): Promise<void> {
    const removeUser = {
      $filter: {
        input: { $ifNull: ['$likedBy', []] },
        as: 'userId',
        cond: { $ne: ['$$userId', userId] },
      },
    };

    await Promise.all([
      News.updateMany({ likedBy: userId }, [
        { $set: { likedBy: removeUser } },
        { $set: { likesCount: { $size: '$likedBy' } } },
      ]),
      Trail.updateMany({ likedBy: userId }, [
        { $set: { likedBy: removeUser } },
        { $set: { 'count.likes': { $size: '$likedBy' } } },
      ]),
      Comment.updateMany({ likedBy: userId }, [
        { $set: { likedBy: removeUser } },
        { $set: { 'count.likes': { $size: '$likedBy' } } },
      ]),
    ]);
  }

  private async removeOrganizerModerator(userId: Types.ObjectId): Promise<void> {
    await Organizer.updateMany(
      { moderators: userId },
      { $pull: { moderators: userId } }
    );
  }

  private async anonymizeResultProfiles(userId: Types.ObjectId): Promise<void> {
    const profile = {
      'profile.firstName': DELETED_FIRST_NAME,
      'profile.lastName': DELETED_LAST_NAME,
      'profile.patronymic': '',
      'profile.team': '',
      'profile.city': '',
      'profile.cityData': null,
    };

    await Promise.all([
      ResultRaceModel.updateMany({ rider: userId }, { $set: profile }),
      GeneralClassificationModel.updateMany({ rider: userId }, { $set: profile }),
    ]);
  }

  private async deleteAvatar(user: IUserModel): Promise<void> {
    if (!user.image || user.imageFromProvider || !user.image.includes('user_image_')) {
      return;
    }

    try {
      const fileName = user.image.replace(fileNameFormUrl, '$1');
      const cloud = new Cloud();
      await cloud.deleteFile({ prefix: fileName });
    } catch (error) {
      await errorLogger(error);
    }
  }

  private async anonymizeUser({
    user,
    actorId,
    basicRoleId,
  }: {
    user: IUserModel;
    actorId: Types.ObjectId;
    basicRoleId: Types.ObjectId;
  }): Promise<void> {
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          email: `deleted-${user.id}@deleted.invalid`,
          emailConfirm: false,
          image: null,
          imageFromProvider: false,
          provider: null,
          credentials: null,
          social: {},
          phone: null,
          team: null,
          city: null,
          cityData: null,
          role: basicRoleId,
          preferences: { showPatronymic: false },
          'person.firstName': DELETED_FIRST_NAME,
          'person.lastName': DELETED_LAST_NAME,
          'person.patronymic': '',
          'person.bio': '',
          'person.birthday': null,
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy: actorId,
        },
        $unset: { authUserId: '' },
      }
    );
  }
}

export const userDeletionService = new UserDeletionService();
