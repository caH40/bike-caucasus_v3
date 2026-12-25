import { getAuth, getAuthDatabase } from '@/lib/auth';
import {
  getAuthAccountErrorMessage,
  getAuthAccountName,
} from '@/constants/auth-accounts';
import { errorLogger } from '@/errors/error';
import {
  getAuthUserFilter,
  getAvailableOAuthUsername,
  syncAppUserUsername,
} from '@/libs/utils/auth/username';
import type { ServerResponse } from '@/types/index.interface';
import type { TAuthAccountsData } from '@/types/auth-accounts';
import { logAuthError, parseAuthApiError } from './auth-error-logger';
import { isDeliverableEmail, mailService } from './mail/nodemailer';

/**
 * Сервис способов входа, привязанных к аккаунту Better Auth.
 */
export class AuthAccountService {
  /**
   * Возвращает привязанные способы входа без токенов и идентификаторов провайдеров.
   */
  async getAccounts(headers: Headers): Promise<ServerResponse<TAuthAccountsData>> {
    try {
      const auth = await getAuth();
      let username: string | null = null;

      try {
        username = await this.ensureUsername(auth, headers);
      } catch (error) {
        await errorLogger(error);
      }

      const accounts = await auth.api.listUserAccounts({ headers });

      return {
        data: {
          accounts: accounts.map((account) => ({
            id: account.id,
            providerId: account.providerId,
            createdAt: new Date(account.createdAt).toISOString(),
          })),
          username,
        },
        ok: true,
        message: 'Привязанные способы входа получены.',
      };
    } catch (error) {
      return this.getErrorResponse<TAuthAccountsData>(error, 'list');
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
      let notification: { email: string; providerId: string } | null = null;

      try {
        const session = await auth.api.getSession({ headers });
        const accounts = await auth.api.listUserAccounts({ headers });
        const account = accounts.find((item) => item.id === accountId);

        if (account && session && isDeliverableEmail(session.user.email)) {
          notification = {
            email: session.user.email,
            providerId: account.providerId,
          };
        }
      } catch (error) {
        await errorLogger(error);
      }

      await auth.api.unlinkAccount({ headers, body: { accountId } });

      if (notification) {
        await this.sendSecurityEmail({
          email: notification.email,
          target: 'authAccountUnlinked',
          providerId: notification.providerId,
        });
      }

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
      await this.ensureUsername(auth, headers);
      await auth.api.setPassword({ headers, body: { newPassword } });

      try {
        const session = await auth.api.getSession({ headers });
        if (session && isDeliverableEmail(session.user.email)) {
          await this.sendSecurityEmail({
            email: session.user.email,
            target: 'authAccountLinked',
            providerId: 'credential',
          });
        }
      } catch (error) {
        await errorLogger(error);
      }

      return { data: null, ok: true, message: 'Пароль установлен. Вход по логину и паролю привязан.' };
    } catch (error) {
      return this.getErrorResponse<null>(error, 'set-password');
    }
  }

  /**
   * Для OAuth-аккаунтов без username создаёт логин из email, чтобы работал вход по паролю.
   * Существующий username не меняется и синхронизируется с прикладной записью User.
   */
  private async ensureUsername(
    auth: Awaited<ReturnType<typeof getAuth>>,
    headers: Headers
  ): Promise<string | null> {
    const session = await auth.api.getSession({ headers });
    if (!session) {
      return null;
    }

    const authUser = session.user as typeof session.user & { username?: string | null };
    const currentUsername =
      typeof authUser.username === 'string' && authUser.username ? authUser.username : null;

    if (currentUsername) {
      await syncAppUserUsername({ authUserId: authUser.id, username: currentUsername });

      return currentUsername;
    }

    const db = await getAuthDatabase();

    const username = await getAvailableOAuthUsername({
      db,
      email: authUser.email,
      excludeAuthUserId: authUser.id,
    });

    await db.collection('authuser').updateOne(getAuthUserFilter(authUser.id), {
      $set: { username, displayUsername: username },
    });
    await syncAppUserUsername({ authUserId: authUser.id, username });

    return username;
  }

  private async sendSecurityEmail({
    email,
    target,
    providerId,
  }: {
    email: string;
    target: 'authAccountLinked' | 'authAccountUnlinked';
    providerId: string;
  }): Promise<void> {
    try {
      await mailService({
        target,
        email,
        additional: { providerName: getAuthAccountName(providerId) },
      });
    } catch (error) {
      await errorLogger(error);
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
