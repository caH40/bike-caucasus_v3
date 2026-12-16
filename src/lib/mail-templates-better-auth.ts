/**
 * Ссылки Better Auth для писем.
 *
 * Better Auth формирует URL в формате:
 * - подтверждение email: {baseURL}/api/auth/verify-email?token=...&callbackURL=...
 * - сброс пароля:        {baseURL}/api/auth/reset-password/{token}?callbackURL=...
 *
 * На сайте используются собственные страницы, поэтому конвертируем URL к ним.
 */

const server = process.env.NEXT_PUBLIC_SERVER_FRONT || 'http://localhost:3000';

/**
 * Ссылка подтверждения email (страница сайта).
 */
export function toConfirmEmailUrl(token: string): string {
  return `${server}/auth/confirm-email/${encodeURIComponent(token)}`;
}

/**
 * Страница установки нового пароля по токену Better Auth.
 */
export function toResetPasswordUrl(token: string): string {
  return `${server}/auth/create-new-password/${encodeURIComponent(token)}`;
}

/**
 * Извлекает токен из URL Better Auth (verify-email или reset-password).
 */
export function extractAuthToken(url: string): string {
  try {
    const parsed = new URL(url);
    const tokenFromQuery = parsed.searchParams.get('token');
    if (tokenFromQuery) {
      return tokenFromQuery;
    }

    // /api/auth/reset-password/{token}
    const match = parsed.pathname.match(/\/reset-password\/([^/]+)/);
    if (match?.[1]) {
      return decodeURIComponent(match[1]);
    }

    return url;
  } catch {
    return url;
  }
}
