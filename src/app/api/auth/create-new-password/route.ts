import { errorRouteHandler } from '@/errors/error-controler';
import { createNewPasswordService } from './service';
import { errorLogger } from '@/errors/error';
import { logAuthError } from '@/services/auth-error-logger';

export async function POST(req: Request) {
  try {
    const data = await req.json();

    if (!data?.password || (!data?.userId && !data?.token)) {
      throw new Error('Нет обязательных параметров для смены пароля');
    }

    const createdNewPassword = await createNewPasswordService({
      ...data,
      headers: new Headers(req.headers),
    });

    return Response.json(createdNewPassword);
  } catch (error) {
    errorLogger(error);
    await logAuthError({
      type: 'reset-password',
      stage: 'set-password',
      message: error instanceof Error ? error.message : 'Ошибка установки нового пароля',
      stack: error instanceof Error ? error.stack : undefined,
    });
    return errorRouteHandler(error, 'Ошибка при создании нового пароля');
  }
}
