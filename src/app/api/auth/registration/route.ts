import { errorLogger } from '@/errors/error';
import { logAuthError } from '@/services/auth-error-logger';
import { postRegistrationService } from './service';
import { errorRouteHandler } from '@/errors/error-controler';

/**
 * Регистрация нового пользователя.
 */
export async function POST(req: Request) {
  try {
    const { username, email, password } = await req.json();

    if (!username || !email || !password) {
      throw new Error('Нет одного или нескольких обязательных параметров для регистрации');
    }

    await postRegistrationService({ username, email, password }, new Headers(req.headers));

    return Response.json({ message: 'Новый пользователь создан', email });
  } catch (error) {
    errorLogger(error);
    await logAuthError({
      type: 'registration',
      stage: 'sign-up',
      message: error instanceof Error ? error.message : 'Ошибка регистрации',
      stack: error instanceof Error ? error.stack : undefined,
    });
    return errorRouteHandler(error, 'error on server');
  }
}
