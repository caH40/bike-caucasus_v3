import { getServerSession } from '@/lib/auth-session';

import FormProfile from '@/components/UI/Forms/FormProfile/FormProfile';
import { UserService } from '@/services/user';
import type { ServerResponse } from '@/types/index.interface';
import type { TUserDto } from '@/types/dto.types';
import { handlerErrorDB } from '@/services/mongodb/error';
import styles from './AccountProfilePage.module.css';

/**
 * Страница изменения данных профиля
 */
export default async function AccountProfilePage() {
  const session = await getServerSession();

  if (!session || !session.user.idDB || !session.user.id) {
    return <h1>Не получен id пользователя</h1>;
  }
  const userService = new UserService();
  const profile = (await userService.getProfile({
    idDB: session.user.idDB,
    isPrivate: true,
  })) as ServerResponse<TUserDto | null>;

  /**
   * Функция для обновления профиля пользователя.
   * @param dataFromClient Данные профиля пользователя.
   * @returns Результат операции обновления профиля.
   */
  const putProfile = async (dataFromClient: FormData): Promise<ServerResponse<any>> => {
    'use server';
    try {
      const currentSession = await getServerSession();
      const userIdDB = currentSession?.user.idDB;
      const id = currentSession?.user.id;
      const profileId = dataFromClient.get('id');

      if (!userIdDB || id === undefined) {
        throw new Error('Нет авторизации для изменения профиля!');
      }

      if (typeof profileId !== 'string' || profileId !== String(id)) {
        throw new Error('Нет прав для изменения чужого профиля!');
      }

      const userService = new UserService();
      return await userService.putProfile(dataFromClient, userIdDB);
    } catch (error) {
      return handlerErrorDB(error);
    }
  };

  return (
    <div className={styles.wrapper}>
      {profile?.data && (
        <FormProfile formData={profile.data} putProfile={putProfile} idUser={session.user.id} />
      )}
    </div>
  );
}
