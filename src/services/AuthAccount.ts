import { getAuth } from '@/lib/auth';
import { getAuthAccountErrorMessage } from '@/constants/auth-accounts';
import type { ServerResponse } from '@/types/index.interface';
import type { TAuthAccountLink } from '@/types/auth-accounts';
import { logAuthError, parseAuthApiError } from './auth-error-logger';

/**
 * Сервис способов входа, привязанных к аккаунту Better Auth.
 */
export class AuthAccountService {
  /**
   * Возвращает привязанные способы входа без токенов и идентификаторов провайдеров.
   */
  async getAccounts(headers: Headers): Promise<ServerResponse<TAuthAccountLink[]>> {
    try {
      const auth = await getAuth();
      const accounts = await auth.api.listUserAccounts({ headers });

      return {
        data: accounts.map((account) => ({
          id: account.id,
          providerId: account.providerId,
          createdAt: new Date(account.createdAt).toISOString(),
        })),
        ok: true,
        message: 'Привязанные способы входа получены.',
      };
    } catch (error) {
      return this.getErrorResponse<TAuthAccountLink[]>(error, 'list');
    }
  }

  /**
   * Отвязывает способ входа от текущего аккаунта.
   */
  async unlink({
    headers,
    accountId,
  }: {
    headers: Headers;
    accountId: string;
  }): Promise<ServerResponse<null>> {
    try {
      if (!accountId || typeof accountId !== 'string') {
        return {
          data: null,
          ok: false,
          message: getAuthAccountErrorMessage('account_not_found'),
          statusCode: 400,
        };
      }

      const auth = await getAuth();
      await auth.api.unlinkAccount({ headers, body: { accountId } });

      return { data: null, ok: true, message: 'Способ входа отвязан.' };
    } catch (error) {
      return this.getErrorResponse<null>(error, 'unlink');
    }
  }

  /**
   * Добавляет текущему аккаунту вход по логину и паролю.
   */
  async setPassword({
    headers,
    newPassword,
  }: {
    headers: Headers;
    newPassword: string;
  }): Promise<ServerResponse<null>> {
    try {
      const auth = await getAuth();
      await auth.api.setPassword({ headers, body: { newPassword } });

      return { data: null, ok: true, message: 'Пароль установлен. Вход по логину и паролю привязан.' };
    } catch (error) {
      return this.getErrorResponse<null>(error, 'set-password');
    }
  }

  private async getErrorResponse<T>(
    error: unknown,
    stage: string
  ): Promise<ServerResponse<T>> {
    const parsed = parseAuthApiError(error);

    await logAuthError({
      type: 'account-link',
      stage,
      message: parsed.message,
      code: parsed.code,
      statusCode: parsed.statusCode,
      stack: parsed.stack,
      cause: parsed.cause,
    });

    return {
      data: null,
      ok: false,
      message: getAuthAccountErrorMessage(parsed.code),
      statusCode: parsed.statusCode,
    };
  }
}

export const authAccountService = new AuthAccountService();
