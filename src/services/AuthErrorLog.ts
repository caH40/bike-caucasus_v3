import { LogsAuthError } from '@/database/mongodb/Models/LogsAuthError';
import { errorLogger } from '@/errors/error';

// types
import type { TGetAuthErrorsDto } from '@/types/dto.types';
import type { ServerResponse } from '@/types/index.interface';
import type { TLogsAuthErrorModel } from '@/types/models.interface';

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
  meta?: Record<string, unknown>; // доп. метаданные (путь, IP, user-agent)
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
 * Сервис логов ошибок аутентификации.
 *
 * Записи хранятся в отдельной коллекции `logsauthErrors` (модель `LogsAuthError`),
 * чтобы не смешивать их с общими ошибками сайта (`LogsError`).
 */
export class AuthErrorLogService {
  /**
   * Сохранение лога ошибки аутентификации.
   * Никогда не бросает исключение наружу: логирование не должно ломать вход.
   */
  public async logError(params: TAuthErrorLogParams): Promise<void> {
    try {
      await LogsAuthError.create({
        type: params.type,
        stage: params.stage,
        provider: params.provider,
        message: truncate(params.message) || 'Без описания ошибки',
        code: params.code,
        statusCode: params.statusCode,
        email: params.email?.toLowerCase(),
        username: params.username?.toLowerCase(),
        stack: truncate(params.stack, 4000),
        meta: params.meta,
      });
    } catch (error) {
      // Ошибка записи в БД не должна ломать процесс аутентификации.
      errorLogger(error);
    }
  }

  /**
   * Получение логов ошибок аутентификации (сначала свежие).
   */
  public async getErrors(): Promise<ServerResponse<TGetAuthErrorsDto[] | null>> {
    try {
      const logsDB = await LogsAuthError.find()
        .sort({ createdAt: -1 })
        .lean<TLogsAuthErrorModel[]>();

      return {
        data: logsDB.map((log, index) => ({
          ...log,
          id: index + 1,
          _id: String(log._id),
        })),
        ok: true,
        message: 'Логи ошибок аутентификации.',
      };
    } catch (error) {
      errorLogger(error);
      return { data: null, ok: false, message: 'Ошибка получения логов аутентификации' };
    }
  }
}
