import { errorLogger } from '@/errors/error';
import { getErrorCause } from '@/errors/parse';
import { LogService } from '@/services/LogService';
import type { TLogsErrorSeverity } from '@/types/models.interface';

const logService = new LogService();

/**
 * Данные для записи лога ошибки аутентификации.
 */
export type TAuthErrorLogParams = {
  type: string; // sign-in, oauth, reset-password, registration, session, ...
  stage?: string; // этап: credentials, oauth-callback, oauth-get-user-info, ...
  provider?: string; // credentials, yandex, vk, ...
  message: string; // текст ошибки
  code?: string; // код ошибки Better Auth
  statusCode?: number; // HTTP-статус
  email?: string; // email попытки входа (без пароля!)
  username?: string; // логин попытки входа (без пароля!)
  stack?: string; // стек ошибки
  cause?: string; // причина ошибки из error.cause
  meta?: Record<string, unknown>; // доп. метаданные (путь, IP, user-agent)
  severity?: TLogsErrorSeverity; // важность ошибки, если нужно переопределить автоматическую
};

/**
 * Обрезает строку до максимальной длины (защита от слишком больших записей).
 */
function truncate(value: string | undefined, max = 1000): string | undefined {
  if (!value) {
    return value;
  }
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

/**
 * Типизация поля ошибки Better Auth (APIError).
 */
type TAuthApiError = {
  status?: string;
  statusCode?: number;
  message?: string;
  name?: string;
  body?: { code?: string; message?: string };
  stack?: string;
  errorStack?: string;
};

/**
 * Извлечение описания ошибки Better Auth для лога.
 */
export function parseAuthApiError(error: unknown): {
  message: string;
  code?: string;
  statusCode?: number;
  stack?: string;
  cause?: string;
} {
  const err = error as TAuthApiError | undefined;

  // Ответ Better Auth — это JSON { message, code }; APIError — объект с body/statusCode.
  const jsonBody = error && typeof error === 'object' && !('body' in (error as object))
    ? (error as { message?: string; code?: string })
    : undefined;

  const code =
    err?.body?.code ||
    (typeof err?.status === 'string' ? err.status : undefined) ||
    (typeof jsonBody?.code === 'string' ? jsonBody.code : undefined);

  const message =
    err?.body?.message ||
    (typeof jsonBody?.message === 'string' ? jsonBody.message : undefined) ||
    (error instanceof Error ? error.message : undefined) ||
    (typeof err?.message === 'string' ? err.message : undefined) ||
    'Неизвестная ошибка аутентификации';

  const statusCode = typeof err?.statusCode === 'number' ? err.statusCode : undefined;

  return {
    message,
    code,
    statusCode,
    stack: error instanceof Error ? error.stack : err?.stack || err?.errorStack,
    cause: getErrorCause(error),
  };
}

/**
 * Определение типа и этапа ошибки по пути эндпоинта Better Auth.
 */
export function describeAuthPath(path: string | undefined): {
  type: string;
  stage?: string;
  provider?: string;
} {
  const p = path || '';

  if (p.startsWith('/callback/')) {
    return {
      type: 'oauth',
      stage: 'oauth-callback',
      provider: p.split('/')[2],
    };
  }
  if (p.startsWith('/sign-in/social')) {
    return { type: 'oauth', stage: 'oauth-sign-in-start' };
  }
  if (p.startsWith('/sign-in/username') || p.startsWith('/sign-in/email')) {
    return { type: 'sign-in', stage: 'credentials', provider: 'credentials' };
  }
  if (p.startsWith('/sign-in/')) {
    return { type: 'sign-in', stage: p.replace('/sign-in/', '') };
  }
  if (p.startsWith('/sign-up')) {
    return { type: 'registration', stage: 'sign-up' };
  }
  if (p.startsWith('/request-password-reset') || p.startsWith('/reset-password')) {
    return { type: 'reset-password', stage: p };
  }
  if (p.startsWith('/verify-email') || p.startsWith('/send-verification-email')) {
    return { type: 'email-verification', stage: p };
  }
  if (p.startsWith('/get-session') || p.startsWith('/sign-out') || p.startsWith('/session')) {
    return { type: 'session', stage: p };
  }
  if (p.startsWith('/link-social') || p.startsWith('/unlink-account')) {
    return { type: 'account-linking', stage: p };
  }

  return { type: 'auth', stage: p || undefined };
}

/**
 * Извлечение email/username из тела запроса (без пароля) для лога.
 */
export function extractAuthIdentifiers(body: unknown): {
  email?: string;
  username?: string;
  provider?: string;
} {
  const b = (body || {}) as Record<string, unknown>;

  const pick = (key: string): string | undefined =>
    typeof b[key] === 'string' ? (b[key] as string) : undefined;

  return {
    email: pick('email'),
    username: pick('username'),
    provider: pick('provider'),
  };
}

/**
 * Запись ошибки аутентификации в лог (не бросает исключений).
 */
export async function logAuthError(params: TAuthErrorLogParams): Promise<void> {
  try {
    await logService.saveError({
      category: 'auth',
      type: params.type,
      stage: params.stage,
      provider: params.provider,
      message: truncate(params.message) || 'Без описания ошибки',
      code: params.code,
      statusCode: params.statusCode,
      email: params.email?.toLowerCase(),
      username: params.username?.toLowerCase(),
      stack: truncate(params.stack, 4000),
      cause: params.cause ? truncate(params.cause) : undefined,
      meta: params.meta,
      severity: params.severity,
    });
  } catch (error) {
    errorLogger(error);
  }
}

/**
 * Логирование ошибки Better Auth из onAPIError / хуков.
 */
export async function logAuthErrorFromUnknown({
  error,
  path,
  body,
  meta,
  type,
  stage,
  provider,
  statusCode,
}: {
  error: unknown;
  path?: string;
  body?: unknown;
  meta?: Record<string, unknown>;
  type?: string;
  stage?: string;
  provider?: string;
  statusCode?: number;
}): Promise<void> {
  const parsed = parseAuthApiError(error);
  const described = describeAuthPath(path);
  const ids = extractAuthIdentifiers(body);

  await logAuthError({
    type: type || described.type,
    stage: stage || described.stage,
    provider: provider || described.provider || ids.provider,
    message: parsed.message,
    code: parsed.code,
    statusCode: statusCode ?? parsed.statusCode,
    email: ids.email,
    username: ids.username,
    stack: parsed.stack,
    cause: parsed.cause,
    meta: { path, ...meta },
  });
}

/**
 * Извлечение пути эндпоинта Better Auth из URL запроса.
 * Возвращает путь относительно /api/auth (например `/sign-in/username`).
 */
export function getAuthApiPath(requestUrl: string): string {
  try {
    const url = new URL(requestUrl);
    const idx = url.pathname.indexOf('/api/auth/');
    return idx >= 0 ? url.pathname.slice(idx + '/api/auth'.length) : url.pathname;
  } catch {
    return requestUrl;
  }
}

/**
 * Безопасное чтение JSON-тела запроса (для логирования email/username).
 * Не бросает исключений и не ломает обработку запроса.
 */
export async function readRequestJson(request: Request): Promise<unknown> {
  try {
    const clone = request.clone();
    const text = await clone.text();
    return text ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
}
