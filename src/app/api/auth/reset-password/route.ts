import { errorRouteHandler } from '@/errors/error-controler';
import { resetPasswordService } from './service';
import { errorLogger } from '@/errors/error';
import { logAuthError } from '@/services/auth-error-logger';

/**
 * Контроллер сброса пароля
 */
export async function POST(req: Request) {
  try {
    const { email } = await req.json();

    const resetPassAnswer = await resetPasswordService(email, new Headers(req.headers));

    return Response.json(resetPassAnswer);
  } catch (error) {
    errorLogger(error);
    await logAuthError({
      type: 'reset-password',
      stage: 'request',
      message: error instanceof Error ? error.message : 'Ошибка запроса сброса пароля',
      stack: error instanceof Error ? error.stack : undefined,
    });
    return errorRouteHandler(error, 'Ошибка сервера при сбросе пароля');
  }
}
