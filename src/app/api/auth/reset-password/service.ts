import { User } from '@/Models/User';
import { PasswordReset } from '@/database/mongodb/Models/Password-reset';

import { mailService } from '@/services/mail/nodemailer';
import { getAuth } from '@/lib/auth';
import { errorLogger } from '@/errors/error';

/**
 * Сервис сброса пароля.
 *
 * Основной путь — Better Auth (requestPasswordReset): письмо с токеном Better Auth
 * отправляется в колбэке sendResetPassword (src/lib/auth.ts), страница смены пароля —
 * /auth/create-new-password/[token].
 *
 * Для пользователей, созданных до миграции и ещё не перенесённых в Better Auth,
 * сохраняется старый путь через PasswordReset и токен из письма.
 */
export async function resetPasswordService(email: string, headers?: Headers): Promise<{
  message: string;
  email: string;
}> {
  const emailLower = email.toLowerCase();

  // Основной путь: Better Auth.
  const userInAuth = await User.findOne({
    email: emailLower,
    authUserId: { $exists: true, $ne: null },
  }).lean<{ _id: unknown }>();

  if (userInAuth) {
    try {
      const auth = await getAuth();
      await auth.api.requestPasswordReset({
        body: { email: emailLower },
        headers: headers ?? new Headers(),
      });
    } catch (error) {
      errorLogger(error);
    }

    return { message: 'Сброс пароля', email };
  }

  // Устаревший путь: пользователи из next-auth / старые аккаунты.
  const userDB = await User.findOne({
    email: emailLower,
    credentials: { $exists: true, $ne: null },
  }).lean<{ _id: unknown; credentials?: { username?: string } }>();

  if (!userDB) {
    return { message: 'Сброс пароля', email };
  }

  const tokenReset = crypto.randomUUID();

  await PasswordReset.create({
    userId: String(userDB._id),
    email: emailLower,
    tokenReset,
    date: Date.now(),
  });

  await mailService({
    target: 'resetPassword',
    email: emailLower,
    auth: {
      token: tokenReset,
      username: userDB.credentials?.username ?? 'username',
    },
  });

  return { message: 'Сброс пароля', email };
}
