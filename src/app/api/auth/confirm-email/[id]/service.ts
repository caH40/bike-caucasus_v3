import { User } from '@/Models/User';
import { UserConfirm } from '@/Models/User-confirm';
import { getAuth } from '@/lib/auth';

/**
 * Сервис подтверждения email.
 *
 * Поддерживает два пути:
 * 1. Токен Better Auth (новая регистрация) — подтверждаем через auth.api.verifyEmail.
 * 2. Старый токен UserConfirm (письма, отправленные до миграции).
 */
export async function confirmEmailService(
  activationToken: string,
  requestHeaders?: Headers
): Promise<string> {
  // 1. Токен Better Auth.
  try {
    const auth = await getAuth();
    const result = await auth.api.verifyEmail({
      query: { token: activationToken },
      headers: requestHeaders ?? new Headers(),
    });

    if (result?.status) {
      const email = decodeEmailFromToken(activationToken);

      if (email) {
        await User.updateOne({ email: email.toLowerCase() }, { $set: { emailConfirm: true } });
      }

      return 'Email подтверждён, аккаунт активирован!';
    }
  } catch {
    // Токен не Better Auth — пробуем legacy.
  }

  // 2. Устаревший путь UserConfirm (письма до миграции).
  const userConfirmDB = await UserConfirm.findOneAndDelete({ activationToken });

  if (userConfirmDB) {
    await User.findOneAndUpdate(
      { _id: userConfirmDB.userId },
      { $set: { emailConfirm: true } }
    );
    return 'Email подтверждён, аккаунт активирован!';
  }

  return 'Ссылка для активации устарела!';
}

/**
 * Извлекает email из payload JWT-токена подтверждения Better Auth.
 * Подпись уже проверена вызовом verifyEmail.
 */
function decodeEmailFromToken(token: string): string | undefined {
  try {
    const payload = token.split('.')[1];
    if (!payload) {
      return undefined;
    }

    const json = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
    };

    return json.email?.toLowerCase();
  } catch {
    return undefined;
  }
}
