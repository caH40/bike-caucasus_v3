import { revalidatePath } from 'next/cache';

import { handlerDateForm } from '@/libs/utils/date';
import { Cloud } from './cloud';
import { fileNameFormUrl } from '@/constants/regex';
import { ImageUploadService } from './ImageUpload';
import { parseCityData } from './City';
import { User } from '@/database/mongodb/Models/User';
import { handlerErrorDB } from './mongodb/error';
import { getCategoryAgeProfile } from '@/libs/utils/age-category';
import { errorLogger } from '@/errors/error';
import { TProfileSimpleDto, TUserDto, TUserDtoPublic } from '@/types/dto.types';
import { dtoGetUser, dtoGetUserPublic, dtoGetUsersSimplePublic } from '@/dto/user';
import type {
  DebugMeta,
  ServerResponse,
  TFormAccount,
  TFormProfile,
  TProfileSimpleFromDB,
  TUserModeratedData,
} from '@/types/index.interface';
import type { IUserModel, TRoleModel } from '@/types/models.interface';

type ParamsGetProfile = {
  idDB?: string;
  id?: Number;
  isPrivate?: boolean;
  ageCategoryVersion?: string; // Название версии категоризации по возрасту
  debugMeta?: DebugMeta;
};

/**
 * Запросы связанные с моделью User
 */
export class UserService {
   
  private errorLogger: (error: unknown, debugMeta?: DebugMeta) => Promise<void>;

  constructor() {
    this.errorLogger = errorLogger;
  }

  // получение данных профиля
  async getProfile({
    idDB,
    id,
    debugMeta,
    isPrivate = false,
    ageCategoryVersion = 'simple',
  }: ParamsGetProfile): Promise<ServerResponse<TUserDto | TUserDtoPublic | null>> {
    try {
      // подключение к БД

      // Проверка, должен быть один из параметров: только id, или только idDB.
      if (!id === !idDB) {
        throw new Error(
          'Обязательно должен быть один из параметров: только id, или только idDB'
        );
      }

      const query = id ? { id, isDeleted: { $ne: true } } : { _id: idDB, isDeleted: { $ne: true } };
      const userDB = await User.findOne(query, {
        'provider.id': false,
        'credentials.password': false,
        'credentials._id': false,
        'social._id': false,
        createdAt: false,
        updatedAt: false,
        __v: false,
      })
        .populate({ path: 'role', select: ['name', 'description', 'permissions'] })
        .lean<Omit<IUserModel, 'role'> & { role: TRoleModel }>();

      if (!userDB) {
        throw new Error('Пользователь не найден');
      }

      // Функция получения возрастной категории из даты рождения.
      const ageCategory = userDB.person?.birthday
        ? await getCategoryAgeProfile({
            birthday: userDB.person.birthday,
            ageCategoryVersion,
            gender: userDB.person.gender,
          })
        : null;

      const userPrivate = dtoGetUser(userDB);

      // Заполнение Имени и Фамилии данными, если они не заданны.
      const userFilledName = {
        ...userPrivate,
        person: {
          ...userPrivate.person,
          firstName: userPrivate.person.firstName,
          lastName: userPrivate.person.lastName,
        },
      };

      const profile = isPrivate ? userPrivate : dtoGetUserPublic(userFilledName, ageCategory);

      return { data: profile, ok: true, message: 'Данные профиля пользователя' };
    } catch (error) {
      this.errorLogger(error, debugMeta);
      return handlerErrorDB(error);
    }
  }

  /**
   * Получает все профили зарегистрированных пользователей.
   */
  async getProfiles(): Promise<ServerResponse<TUserDto[] | null>> {
    try {
      // Подключение к базе данных

      // Получение всех пользователей из базы данных и преобразование результата в простой объект JavaScript
      const usersDB = await User.find(
        { isDeleted: { $ne: true } },
        {
          'provider.id': false,
          'provider._id': false,
          'credentials.password': false,
          'credentials._id': false,
          'social._id': false,
        }
      )
        .populate('role')
        .lean<(Omit<IUserModel, 'role'> & { role: TRoleModel })[]>();

      // Заполнение Имени и Фамилии данными, если они не заданны.
      const usersFilledName = usersDB.map((user) => ({
        ...user,
        person: {
          ...user.person,
          firstName: user.person.firstName || 'Имя',
          lastName: user.person.lastName || 'Фамилия',
        },
      }));

      const users = usersFilledName.map((user) => dtoGetUser(user));

      // Возвращение данных всех пользователей с успешным статусом
      return { data: users, ok: true, message: 'Данные всех пользователей.' };
    } catch (error) {
      this.errorLogger(error);
      return handlerErrorDB(error);
    }
  }

  /**
   * Получает все профили зарегистрированных пользователей.
   */
  async putUserModeratedData({
    user,
  }: {
    user: TUserModeratedData;
  }): Promise<ServerResponse<null>> {
    try {
      // Подключение к базе данных

      const cityData = parseCityData(user.cityData);
      const query = {
        role: user.roleId,
        ...(user.person.firstName && { 'person.firstName': user.person.firstName }),
        ...(user.person.lastName && { 'person.lastName': user.person.lastName }),
        ...(user.person.patronymic && { 'person.patronymic': user.person.patronymic }),
        ...(user.person.gender && { 'person.gender': user.person.gender }),
        ...(user.city && { city: user.city }),
        ...(user.cityData !== undefined && { cityData: cityData ?? null }),
      };

      const userDB = await User.findOneAndUpdate(
        { id: user.id, isDeleted: { $ne: true } },
        { ...query }
      );

      if (!userDB) {
        throw new Error(`Не найден пользователь для изменения данных с id:${user.id}`);
      }

      // Возвращение данных всех пользователей с успешным статусом
      return { data: null, ok: true, message: 'Данные всех пользователей.' };
    } catch (error) {
      this.errorLogger(error);
      return handlerErrorDB(error);
    }
  }

  /**
   * Обновляет профиль пользователя в базе данных и загружает новое изображение профиля, если оно было изменено.
   * @param {FormData} profileEdited - Данные профиля, включая измененные поля.
   * @param {Object} options - Объект с параметрами для загрузки изображения. Для `https://${bucketName}.${domainCloudName}/${fileName}
   * @param options.cloudName - Название облачного сервиса для загрузки изображения (должно быть 'vk').
   * @param options.bucketName - Название бакета для загрузки изображения.
   * @param options.domainCloudName - Доменное имя облачного сервиса для формирования URL изображения.
   * @returns Объект с результатом операции или ошибкой.
   */
  async putProfile(profileEdited: FormData, userIdDB: string): Promise<ServerResponse<null>> {
    const cloud = new Cloud();
    const promotedKeys: string[] = [];
    const temporaryKeys: string[] = [];
    let isSaved = false;

    try {
      const profile = {} as TFormProfile;

      for (const [key, value] of [...profileEdited]) {
        profile[key] = value;
      }

      const cityData = parseCityData(profile.cityData);

      // Выброс ошибки, если отсутствует идентификатор пользователя в профиле.
      if (!profile.id) {
        throw new Error('Нет id пользователя');
      }

      const userDB = await User.findOne(
        { id: profile.id },
        { image: true, _id: false }
      ).lean<{ image?: string | null }>();

      if (!userDB) {
        throw new Error('Не найден пользователь для обновления профиля!');
      }

      let imageUrlForSave = '';
      let oldImageUrl = '';

      if (profile.imageTicket) {
        const uploadService = new ImageUploadService();
        const imageUpload = await uploadService.promoteUpload({
          ticket: profile.imageTicket,
          userId: userIdDB,
          entity: 'profile',
          mode: 'edit',
          scopeId: String(profile.id),
        });

        if (!imageUpload.ok || !imageUpload.data) {
          throw new Error(imageUpload.message);
        }

        promotedKeys.push(imageUpload.data.finalKey);
        temporaryKeys.push(imageUpload.data.tempKey);
        imageUrlForSave = imageUpload.data.url;
        oldImageUrl = userDB.image ?? '';
      }

      // Преобразование даты рождения в ISO формат.
      const birthday = handlerDateForm.getIsoDate(profile.birthday);

      // Формирование запроса для обновления профиля в базе данных.
      const query: any = {
        'person.lastName': profile.lastName,
        'person.firstName': profile.firstName,
        'person.patronymic': profile.patronymic,
        'person.birthday': birthday,
        'person.gender': profile.gender,
        'person.bio': profile.bio,
        city: cityData?.locality ?? profile.city,
        cityData: cityData ?? null,
        imageFromProvider: profile.imageFromProvider === 'true',
      };

      //если загружалась новая фотография
      if (profile.imageTicket) {
        query.image = imageUrlForSave;
      }

      const updatedUser = await User.findOneAndUpdate(
        { id: profile.id },
        {
          $set: query,
        }
      );

      if (!updatedUser) {
        throw new Error('Не удалось сохранить данные профиля пользователя!');
      }

      isSaved = true;

      if (oldImageUrl) {
        await cloud.deleteFile({
          prefix: oldImageUrl.replace(fileNameFormUrl, '$1'),
        });
      }
      await Promise.all(temporaryKeys.map((prefix) => cloud.deleteFile({ prefix })));

      // Обновления ревалидация данных на указанных страницах.
      revalidatePath(`/profile/${profile.id}`);
      // revalidatePath('/admin/users'); // эта страница с 'force-dynamic'
      return { data: null, ok: true, message: 'Обновленные данные профиля сохранены!' };
    } catch (error) {
      if (!isSaved) {
        await Promise.all(
          promotedKeys.map((prefix) => cloud.deleteFile({ prefix }))
        );
      }

      // this.errorLogger(error); // логирование
      return handlerErrorDB(error);
    }
  }

  /**
   * Обновляет информацию об аккаунте пользователя.
   * @param accountEdited - Отредактированные данные аккаунта пользователя.
   * @returns Промис, содержащий информацию об успешном выполнении операции или об ошибке.
   */
  public async putAccount(accountEdited: TFormAccount): Promise<ServerResponse<null>> {
    try {
      // Выбрасывается ошибка, если отсутствует идентификатор пользователя в профиле.
      if (!accountEdited.id) {
        throw new Error('Нет id пользователя');
      }

      // Подключение к базе данных.

      // Формирование запроса для обновления профиля в базе данных.
      const query: any = {
        'social.telegram': accountEdited.social.telegram,
        'social.vk': accountEdited.social.vk,
        'social.strava': accountEdited.social.strava,
        'social.komoot': accountEdited.social.komoot,
        'social.whatsapp': accountEdited.social.whatsapp,
        'social.garminConnect': accountEdited.social.garminConnect,
        phone: accountEdited.phone,
        'preferences.showPatronymic': accountEdited.preferences.showPatronymic,
      };

      // Обновление данных профиля в базе данных.
      await User.findOneAndUpdate(
        { id: accountEdited.id },
        {
          $set: query,
        }
      );

      // Обновление пути валидации.
      revalidatePath(`/account`);

      return { data: null, ok: true, message: 'Обновленные данные профиля сохранены!' };
    } catch (error) {
      this.errorLogger(error); // логирование
      return handlerErrorDB(error);
    }
  }

  /**
   * Получение списка пользователей по поисковой фразе для фамилии.
   */
  public async findUsers(
    lastNameSearch: string
  ): Promise<ServerResponse<TProfileSimpleDto[] | null>> {
    try {
      // Выбрасывается ошибка, если отсутствует идентификатор пользователя в профиле.
      if (lastNameSearch?.length < 3) {
        throw new Error('Поиск осуществляется по запросу больше чем 2 символа!');
      }

      // Подключение к базе данных.

      // Обновление данных профиля в базе данных.
      const usersDB = await User.find(
        {
          'person.lastName': { $regex: lastNameSearch, $options: 'i' },
          isDeleted: { $ne: true },
        },
        {
          id: true,
          'person.firstName': true,
          'person.lastName': true,
          'person.patronymic': true,
          'person.birthday': true,
          'person.gender': true,
          city: true,
          cityData: true,
        }
      ).lean<TProfileSimpleFromDB[]>();

      const usersDto = dtoGetUsersSimplePublic(usersDB);

      return { data: usersDto, ok: true, message: 'Обновленные данные профиля сохранены!' };
    } catch (error) {
      this.errorLogger(error);
      return handlerErrorDB(error);
    }
  }
}
