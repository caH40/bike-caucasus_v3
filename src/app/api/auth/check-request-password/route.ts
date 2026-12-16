import { errorRouteHandler } from '@/errors/error-controler';
import { checkRequestPasswordService } from './service';
import { errorLogger } from '@/errors/error';
import { logAuthError } from '@/services/auth-error-logger';

export async function POST(req: Request) {
  try {
    const data = await req.json();

    if (!data?.id) {
      throw new Error('Ошибка при проверке на сброс пароля');
    }

    const result = await checkRequestPasswordService(data.id);

    return Response.json({
      message: 'Запрос на сброс пароля актуальный!',
      userId: result.userId,
      source: result.source,
    });
  } catch (error) {
    errorLogger(error);
    await logAuthError({
      type: 'reset-password',
      stage: 'check-token',
      message: error instanceof Error ? error.message : 'Ошибка проверки токена сброса',
      stack: error instanceof Error ? error.stack : undefined,
    });
    return errorRouteHandler(error, 'Ошибка при проверке на сброс пароля');
  }
}
