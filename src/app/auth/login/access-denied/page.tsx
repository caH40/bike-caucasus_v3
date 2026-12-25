import Link from '@/components/RouteLoading/NavigationLink';

import AuthBlock from '@/components/UI/AuthBlock/AuthBlock';
import { LegalNotice } from '@/components/LegalNotice/LegalNotice';
import OAuthRegistrationConfirm from '@/components/OAuthRegistrationConfirm/OAuthRegistrationConfirm';
import t from '@/locales/ru/authorization.json';
import {
  authAccountMethods,
  getAuthAccountErrorMessage,
} from '@/constants/auth-accounts';
import styles from './access-denied.module.css';
import loginStyles from '../page.module.css';

type Props = {
  params: Promise<{}>;
  searchParams: Promise<{
    error?: string;
    error_description?: string;
    provider?: string;
    callbackUrl?: string;
  }>;
};

export default async function AccessDenied(props: Props) {
  const searchParams = await props.searchParams;

  const { error, error_description, provider, callbackUrl } = searchParams;
  const isAccountNotLinked = error?.toLowerCase() === 'account_not_linked';
  const registrationProvider =
    provider === 'vk' || provider === 'yandex' ? provider : null;
  const isRegistrationRequired =
    error?.toLowerCase() === 'signup_disabled' && registrationProvider !== null;
  const providerName =
    authAccountMethods.find((method) => method.providerId === registrationProvider)?.name ??
    'сервис входа';
  const returnUrl =
    callbackUrl?.startsWith('/') && !callbackUrl.startsWith('//') ? callbackUrl : '/';
  const errorMessage = error ? getAuthAccountErrorMessage(error) : '';

  return (
    <AuthBlock>
      <h2 className={isRegistrationRequired ? loginStyles.title : styles.title}>
        {isRegistrationRequired
          ? t.registration.title
          : isAccountNotLinked
            ? 'Аккаунт уже зарегистрирован'
            : 'Отказ в доступе'}
      </h2>
      {isRegistrationRequired && registrationProvider ? (
        <div>
          <div className={loginStyles.announcement}>
            Учётной записи с этим способом пока нет. Нажмите «Регистрация» — будет
            создана новая учётная запись и выполнена регистрация через {providerName}.
          </div>
          <div className={styles.providers}>
            <OAuthRegistrationConfirm
              provider={registrationProvider}
              callbackUrl={returnUrl}
            />
          </div>
          <div className={loginStyles.announcement}>
            <LegalNotice actionText="Нажимая «Регистрация»" />
          </div>
          <div className={loginStyles.announcement}>{t.registration.announcement}</div>
        </div>
      ) : error ? (
        <div className={styles.text}>
          <p>{errorMessage}</p>
          {error_description && !isAccountNotLinked && <p>{error_description}</p>}
          {isAccountNotLinked && (
            <div className={styles.links}>
              <Link href="/auth/login" className={styles.link}>
                Войти существующим способом
              </Link>
              <Link href="/account/details" className={styles.link}>
                Настройки аккаунта → Способы входа
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className={styles.text}>
          Непредвиденная ошибка при аутентификации. Возможные причины:
          <ul className={styles.list}>
            <li>не получены данные из провайдера доступа (соцсеть)</li>
            <li>
              в системе уже есть пользователь с таким email. Войдите привязанным к аккаунту
              способом и добавьте новый способ в настройках аккаунта.
            </li>
          </ul>
        </div>
      )}

      <div>
        <Link href="/" className={styles.link}>
          на главную
        </Link>
      </div>
    </AuthBlock>
  );
}
