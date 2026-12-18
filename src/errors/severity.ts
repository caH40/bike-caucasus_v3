import type { TLogsErrorCategory, TLogsErrorSeverity } from '@/types/models.interface';

/**
 * Имена ошибок, которые свидетельствуют о недоступности инфраструктуры.
 */
const criticalErrorNames = new Set([
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoServerSelectionError',
  'MongoTopologyClosedError',
  'MongoWaitQueueTimeoutError',
  'MongooseServerSelectionError',
]);

/**
 * Коды сетевых ошибок, при которых операция не дошла до приложения или БД.
 */
const criticalErrorCodes = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'EPIPE',
]);

type TSeverityErrorData = {
  category?: TLogsErrorCategory;
  type?: string;
  statusCode?: number;
  code?: string;
};

/**
 * Определяет важность ошибки по её типу, статусу и коду.
 *
 * - critical: ошибки инфраструктуры и HTTP 5xx;
 * - major: сбои OAuth, регистрации, смены пароля и прочие неожиданные ошибки;
 * - minor: неверные учётные данные, валидация и другие ошибки пользовательского ввода.
 *
 * @param data - Поля ошибки, необходимые для классификации.
 * @param fallback - Важность для неклассифицированных ошибок приложения.
 */
export function getErrorSeverity(
  { category = 'app', type, statusCode, code }: TSeverityErrorData,
  fallback: TLogsErrorSeverity = 'major'
): TLogsErrorSeverity {
  if (typeof statusCode === 'number' && statusCode >= 500) {
    return 'critical';
  }

  if (
    (type && criticalErrorNames.has(type)) ||
    (code && criticalErrorCodes.has(code))
  ) {
    return 'critical';
  }

  if (category === 'auth') {
    if (type === 'sign-in' || type === 'session') {
      return 'minor';
    }

    if (
      type === 'oauth' ||
      type === 'registration' ||
      type === 'reset-password' ||
      type === 'email-verification' ||
      type === 'account-linking'
    ) {
      return 'major';
    }

    if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) {
      return 'minor';
    }

    return 'major';
  }

  // Дубликат уникального индекса MongoDB — ошибка пользовательских данных.
  if (code === '11000') {
    return 'minor';
  }

  if (
    type === 'ValidationError' ||
    type === 'ZodError' ||
    (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500)
  ) {
    return 'minor';
  }

  return fallback;
}
