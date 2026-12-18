import type { TLogsErrorParsed } from '@/types/index.interface';
import type { TLogsErrorSeverity } from '@/types/models.interface';
import { getErrorSeverity } from './severity';

/**
 * Извлекает строковое описание причины ошибки.
 */
export function getErrorCause(error: unknown): string | undefined {
  const cause = (error as { cause?: unknown } | null)?.cause;

  if (!cause) {
    return undefined;
  }

  let value: string | undefined;

  if (cause instanceof Error) {
    value = `${cause.name}: ${cause.message}`;
  } else if (typeof cause === 'string') {
    value = cause;
  } else {
    try {
      value = JSON.stringify(cause);
    } catch {
      value = undefined;
    }
  }

  return value && value.length > 1000 ? `${value.slice(0, 1000)}…` : value;
}

/**
 * Обработка полей получаемого error и возврат в нужном формате.
 * @param error - Ошибка для преобразования.
 * @param defaultSeverity - Важность для неклассифицированных ошибок.
 */
export const parseError = (
  error: unknown,
  defaultSeverity: TLogsErrorSeverity = 'major'
): TLogsErrorParsed => {
  if (error instanceof Error) {
    const message = error?.message || 'Нет описания ошибки';
    const type = error.constructor?.name || error.name;
    const err = error as Error & {
      statusCode?: unknown;
      status?: unknown;
      code?: unknown;
    };
    const statusCode =
      typeof err.statusCode === 'number'
        ? err.statusCode
        : typeof err.status === 'number'
          ? err.status
          : undefined;
    const code =
      typeof err.code === 'string' || typeof err.code === 'number'
        ? String(err.code)
        : undefined;

    return {
      type,
      severity: getErrorSeverity(
        { category: 'app', type, statusCode, code },
        defaultSeverity
      ),
      message,
      stack: error.stack,
      cause: getErrorCause(error),
      statusCode,
      code,
    };
  }

  return {
    type: typeof error,
    severity: defaultSeverity,
    message: 'Сгенерированная ошибка не типа Error',
  };
};
