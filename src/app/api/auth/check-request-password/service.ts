import { PasswordReset } from '@/database/mongodb/Models/Password-reset';
import { User } from '@/Models/User';
import { getAuth } from '@/lib/auth';

/**
 * Проверка токена смены пароля.
 *
 * Поддерживает:
 * 1. Токен Better Auth (reset-password:<token>) — ищем запись verification.
 * 2. Старый токен PasswordReset (письма до миграции).
 */
export async function checkRequestPasswordService(
  id: string
): Promise<{ userId: string; source: 'better-auth' | 'legacy' }> {
  // 1. Токен Better Auth.
  try {
    const auth = await getAuth();
    const ctx = await auth.$context;
    const verification = await ctx.internalAdapter
      .findVerificationValue(`reset-password:${id}`)
      .catch(() => null);

    if (verification && new Date(verification.expiresAt) > new Date()) {
      const authUserId = String(verification.value || '');

      if (authUserId) {
        let userDB = await User.findOne({ authUserId }, { _id: true }).lean<{
          _id: unknown;
        }>();

        if (!userDB) {
          const authUser = await ctx.internalAdapter.findUserById(authUserId);
          if (authUser?.email) {
            userDB = await User.findOne(
              { email: authUser.email.toLowerCase() },
              { _id: true }
            ).lean<{ _id: unknown }>();
          }
        }

        if (userDB?._id) {
          return { userId: String(userDB._id), source: 'better-auth' };
        }
      }
    }
  } catch {
    // Продолжаем с legacy-проверкой.
  }

  // 2. Старый токен PasswordReset.
  const passwordResetDB = await PasswordReset.findOne({ tokenReset: id });

  if (!passwordResetDB) {
    throw new Error('Ошибка при проверке на сброс пароля');
  }

  return { userId: passwordResetDB.userId, source: 'legacy' };
}
