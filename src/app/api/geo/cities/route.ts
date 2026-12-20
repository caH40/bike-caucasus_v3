import { getAppSession } from '@/lib/auth';
import { errorLogger } from '@/errors/error';
import { cityService } from '@/services/City';
import { ErrorCustom } from '@/services/Error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Возвращает подсказки городов по query или координаты города по uri.
 */
export async function GET(req: Request) {
  try {
    const session = await getAppSession(req.headers);
    if (!session?.user) {
      return Response.json(
        { data: null, ok: false, message: 'Требуется авторизация' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get('query')?.trim() ?? '';
    const uri = searchParams.get('uri')?.trim() ?? '';

    if (query && uri) {
      return Response.json(
        { data: null, ok: false, message: 'Передайте только один параметр: query или uri' },
        { status: 400 }
      );
    }

    const userId = String(session.user.idDB ?? session.user.id);

    if (uri) {
      cityService.checkRateLimit(userId);
      const city = await cityService.resolve(uri);

      return Response.json({
        data: city,
        ok: true,
        message: 'Данные города получены',
      });
    }

    if (query.length < 2) {
      return Response.json({
        data: [],
        ok: true,
        message: 'Начните вводить название города',
      });
    }

    cityService.checkRateLimit(userId);
    const cities = await cityService.suggest(query);

    return Response.json({
      data: cities,
      ok: true,
      message: 'Подсказки городов получены',
    });
  } catch (error) {
    if (!(error instanceof ErrorCustom)) {
      await errorLogger(error);
    }

    const statusCode = error instanceof ErrorCustom ? error.statusCode : 500;
    const message =
      error instanceof Error ? error.message : 'Непредвиденная ошибка при поиске города';

    return Response.json(
      { data: null, ok: false, message, statusCode },
      { status: statusCode }
    );
  }
}
