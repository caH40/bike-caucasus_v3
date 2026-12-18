'use server';

import { logAuthError } from '@/services/auth-error-logger';

/**
 * Серверный экшен логирования неудачных попыток входа с клиента.
 *
 * Вызывается со страницы входа (вход по логину/паролю, соцпровайдеры) — когда
 * Better Auth вернул ошибку, но запрос не дошёл до нашего route handler
 * (например, ошибка клиентской валидации/сети).
 *
 * Пароль никогда не передаётся и не логируется.
 */
export async function logAuthFailureAction(params: {
  type: string;
  stage?: string;
  provider?: string;
  message: string;
  code?: string;
  statusCode?: number;
  email?: string;
  username?: string;
}): Promise<void> {
  try {
    await logAuthError({
      type: params.type || 'auth',
      stage: params.stage,
      provider: params.provider,
      message: params.message || 'Ошибка аутентификации',
      code: params.code,
      statusCode: params.statusCode,
      email: params.email,
      username: params.username,
      meta: { source: 'client' },
    });
  } catch {
    // Логирование не должно ломать страницу входа.
  }
}
