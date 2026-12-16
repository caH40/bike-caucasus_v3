import { errorRouteHandler } from '@/errors/error-controler';
import { createNewPasswordService } from './service';
import { errorLogger } from '@/errors/error';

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
    return errorRouteHandler(error, 'Ошибка при создании нового пароля');
  }
}
