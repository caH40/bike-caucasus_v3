export type TAuthAccountMethod = {
  providerId: string;
  name: string;
  description: string;
  iconSrc?: string;
};

export const authAccountMethods: TAuthAccountMethod[] = [
  {
    providerId: 'credential',
    name: 'Логин и пароль',
    description: 'Вход по логину и паролю.',
  },
  {
    providerId: 'vk',
    name: 'VK ID',
    description: 'Вход через VK ID.',
    iconSrc: '/images/icons/vk.svg',
  },
  {
    providerId: 'yandex',
    name: 'Яндекс ID',
    description: 'Вход через Яндекс ID.',
    iconSrc: '/images/icons/yandex.svg',
  },
];

/**
 * Название способа входа для писем и интерфейса.
 */
export function getAuthAccountName(providerId: string): string {
  return (
    authAccountMethods.find((method) => method.providerId === providerId)?.name ??
    providerId
  );
}

const AUTH_ACCOUNT_ERROR_MESSAGES: Record<string, string> = {
  account_not_linked:
    'Пользователь с таким email уже зарегистрирован, но этот способ входа ещё не привязан к аккаунту. Если это вы — войдите уже привязанным способом и добавьте новый способ в настройках аккаунта.',
  signup_disabled: 'Учётной записи ещё нет. Подтвердите регистрацию нового аккаунта.',
  email_does_not_match:
    'Нельзя привязать этот способ: email в выбранном сервисе отличается от основного email аккаунта.',
  linking_different_emails_not_allowed:
    'Нельзя привязать этот способ: email в выбранном сервисе отличается от основного email аккаунта.',
  account_already_linked_to_different_user:
    'Этот способ входа уже привязан к другому аккаунту.',
  social_account_already_linked: 'Этот способ входа уже привязан к аккаунту.',
  linked_account_already_exists: 'Этот способ входа уже привязан к аккаунту.',
  unable_to_link_account: 'Не удалось привязать способ входа. Попробуйте ещё раз.',
  linking_not_allowed:
    'Не удалось привязать способ входа: email в этом сервисе не подтверждён.',
  failed_to_unlink_last_account: 'Нельзя отвязать единственный способ входа.',
  account_not_found: 'Способ входа не найден. Обновите страницу и попробуйте снова.',
  account_not_found_in_user: 'Способ входа не найден. Обновите страницу и попробуйте снова.',
  password_too_short: 'Пароль слишком короткий: нужно не менее 6 символов.',
  password_too_long: 'Пароль слишком длинный: максимум 128 символов.',
  password_already_set: 'Пароль уже установлен.',
  session_expired: 'Сессия устарела. Войдите в аккаунт заново и повторите действие.',
  session_not_fresh: 'Сессия устарела. Войдите в аккаунт заново и повторите действие.',
  provider_not_found: 'Выбранный сервис входа недоступен.',
  email_not_found: 'Сервис не передал email, поэтому привязать его нельзя.',
  email_not_verified: 'Email в выбранном сервисе не подтверждён.',
  unable_to_get_user_info:
    'Сервис входа не передал данные профиля или email. Войдите другим способом или зарегистрируйтесь по логину и паролю.',
};

/**
 * Возвращает понятное пользователю сообщение об ошибке Better Auth.
 */
export function getAuthAccountErrorMessage(code?: string | null): string {
  const normalizedCode = code?.trim().toLowerCase();

  if (normalizedCode && AUTH_ACCOUNT_ERROR_MESSAGES[normalizedCode]) {
    return AUTH_ACCOUNT_ERROR_MESSAGES[normalizedCode];
  }

  return 'Не удалось выполнить действие со способом входа. Попробуйте ещё раз.';
}

/**
 * Адрес страницы ошибки OAuth с сохранением провайдера и исходного callbackURL.
 */
export function getOAuthErrorCallbackUrl(provider: string, callbackUrl: string): string {
  const searchParams = new URLSearchParams({ provider, callbackUrl });
  return `/auth/login/access-denied?${searchParams.toString()}`;
}
