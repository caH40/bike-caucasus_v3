import bcrypt from 'bcryptjs';

import { PasswordReset } from '@/database/mongodb/Models/Password-reset';
import { User } from '@/database/mongodb/Models/User';

import { mailService } from '@/services/mail/nodemailer';
import { getAuth } from '@/lib/auth';
import { errorLogger } from '@/errors/error';
import type { IUserModel } from '@/types/models.interface';

type Params = {
  password: string;
  userId: string;
  token?: string; // токен Better Auth (новый флоу)
  headers?: Headers;
};

/**
 * Сервис установки нового пароля.
 *
 * Новый флоу (Better Auth): передаётся token из письма. Пароль меняется через
 * auth.api.resetPassword — Better Auth сам обновляет account.password.
 *
 * Старый флоу (legacy PasswordReset): по userId (токен → userId через
 * check-request-password), пароль пишется в users.credentials.password.
 */
export async function createNewPasswordService({
  password: newPassword,
  userId,
  token,
  headers,
}: Params) {
  // 1. Новый флоу Better Auth.
  if (token) {
    const auth = await getAuth();
    const result = await auth.api.resetPassword({
      body: { newPassword, token },
      headers: headers ?? new Headers(),
    });

    if (!result) {
      throw new Error('Ошибка при изменении пароля');
    }

    const userDB = await User.findOne({ _id: userId }).lean<IUserModel>();

    await sendPasswordChangedEmail(userDB, newPassword);

    return { message: 'Пароль изменен и отправлен на Вашу почту!' };
  }

  // 2. Legacy-флоу: старый токен PasswordReset.
  const salt = await bcrypt.genSalt(10);
  const passwordHashed = await bcrypt.hash(newPassword, salt);

  const userDB: IUserModel | null = await User.findOneAndUpdate(
    { _id: userId },
    { $set: { 'credentials.password': passwordHashed } }
  );

  if (!userDB || !userDB.credentials) {
    throw new Error('Ошибка при изменении пароля');
  }

  await PasswordReset.deleteMany({ userId });

  await sendPasswordChangedEmail(userDB, newPassword);

  return { message: 'Пароль изменен и отправлен на Вашу почту!' };
}

async function sendPasswordChangedEmail(
  userDB: IUserModel | null,
  newPassword: string
): Promise<void> {
  if (!userDB) {
    return;
  }

  try {
    await mailService({
      target: 'savedNewPassword',
      email: userDB.email,
      auth: {
        token: 'нет токена',
        username: userDB.credentials?.username ?? 'username',
        password: newPassword,
      },
    });
  } catch (error) {
    errorLogger(error);
  }
}
