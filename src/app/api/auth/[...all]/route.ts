import { toNextJsHandler } from 'better-auth/next-js';

import { getAuth } from '@/lib/auth';
import {
  getAuthApiPath,
  logAuthErrorFromUnknown,
  readRequestJson,
} from '@/services/auth-error-logger';

/**
 * Обработчик всех эндпоинтов Better Auth с логированием ошибок аутентификации.
 *
 * Ошибки Better Auth (неверный пароль, сбой OAuth-колбэка, ошибка обмена кода,
 * ошибка получения профиля провайдера и т.д.) возвращаются в виде Response с
 * 4xx/5xx — перехватываем их и пишем в коллекцию логов аутентификации.
 */
async function authHandler(request: Request): Promise<Response> {
  const auth = await getAuth();
  const path = getAuthApiPath(request.url);
  // Тело читаем как можно раньше (через клон), пока его не израсходовал сам handler.
  const requestBody = await readRequestJson(request);

  try {
    const response = await auth.handler(request);

    if (response.status >= 400) {
      // Тело ошибки может содержать { message, code } — читаем его для лога.
      let errorBody: unknown;
      try {
        const clone = response.clone();
        errorBody = JSON.parse(await clone.text());
      } catch {
        errorBody = undefined;
      }

      await logAuthErrorFromUnknown({
        error: errorBody ?? { message: `HTTP ${response.status}` },
        path,
        body: requestBody,
        meta: { method: request.method, status: response.status },
        statusCode: response.status,
      });
    }

    return response;
  } catch (error) {
    await logAuthErrorFromUnknown({
      error,
      path,
      body: requestBody,
      meta: { method: request.method },
    });
    throw error;
  }
}

export const { GET, POST } = toNextJsHandler({ handler: authHandler });
