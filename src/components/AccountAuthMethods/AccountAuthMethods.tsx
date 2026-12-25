'use client';

import { FormEvent, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import Wrapper from '@/components/Wrapper/Wrapper';
import Button from '@/components/UI/Button/Button';
import BoxInput from '@/components/UI/BoxInput/BoxInput';
import BoxInputSimple from '@/components/UI/BoxInput/BoxInputSimple';
import { authClient } from '@/lib/auth-client';
import { setAuthAccountPassword, unlinkAuthAccount } from '@/actions/auth-accounts';
import {
  authAccountMethods,
  getAuthAccountErrorMessage,
} from '@/constants/auth-accounts';
import type { TAuthAccountLink } from '@/types/auth-accounts';
import styles from './AccountAuthMethods.module.css';

type Props = {
  accounts: TAuthAccountLink[];
  username: string | null;
  email: string;
  initialError?: string;
};

type TLinkableProvider = 'vk' | 'yandex';

/**
 * Управление способами входа, привязанными к текущему аккаунту.
 */
export default function AccountAuthMethods({
  accounts,
  username,
  email,
  initialError,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState(
    initialError ? getAuthAccountErrorMessage(initialError) : ''
  );
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const knownProviderIds = new Set(authAccountMethods.map((method) => method.providerId));
  const methods = [
    ...authAccountMethods.map((method) => ({
      ...method,
      account: accounts.find((account) => account.providerId === method.providerId),
    })),
    ...accounts
      .filter((account) => !knownProviderIds.has(account.providerId))
      .map((account) => ({
        providerId: account.providerId,
        name: account.providerId,
        description: 'Подключённый способ входа.',
        iconSrc: undefined,
        account,
      })),
  ];
  const canUnlink = accounts.length > 1;

  const linkAccount = async (provider: TLinkableProvider) => {
    setBusy(`link-${provider}`);
    setActionError('');

    try {
      const { error } = await authClient.linkSocial({
        provider,
        callbackURL: '/account/details',
        errorCallbackURL: '/account/details',
      });

      if (error) {
        const message = getAuthAccountErrorMessage(error.code);
        setActionError(message);
        toast.error(message);
        setBusy(null);
      }
    } catch {
      const message = getAuthAccountErrorMessage();
      setActionError(message);
      toast.error(message);
      setBusy(null);
    }
  };

  const handleUnlink = async (account: TAuthAccountLink, name: string) => {
    if (!window.confirm(`Отвязать способ входа «${name}» от аккаунта?`)) {
      return;
    }

    setBusy(`unlink-${account.id}`);
    setActionError('');
    const response = await unlinkAuthAccount(account.id);
    setBusy(null);

    if (response.ok) {
      toast.success(response.message);
      setShowPasswordForm(false);
      router.refresh();
    } else {
      setActionError(response.message);
      toast.error(response.message);
    }
  };

  const handleSetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError('');
    setActionError('');

    if (newPassword.length < 6) {
      setPasswordError('Пароль должен содержать не менее 6 символов.');
      return;
    }

    if (newPassword.length > 128) {
      setPasswordError('Пароль должен содержать не более 128 символов.');
      return;
    }

    if (newPassword !== repeatPassword) {
      setPasswordError('Пароли не совпадают.');
      return;
    }

    setBusy('password');
    const response = await setAuthAccountPassword(newPassword);
    setBusy(null);

    if (response.ok) {
      setNewPassword('');
      setRepeatPassword('');
      setShowPasswordForm(false);
      toast.success(response.message);
      router.refresh();
    } else {
      setPasswordError(response.message);
      toast.error(response.message);
    }
  };

  return (
    <Wrapper title="Способы входа">
      <p className={styles.lead}>
        Основной email аккаунта: <strong>{email}</strong>. К аккаунту можно привязать
        несколько способов входа. Привязать сервис можно только с тем же email, что указан
        в аккаунте.
      </p>

      {actionError && (
        <p className={styles.error} role="alert">
          {actionError}
        </p>
      )}

      <ul className={styles.list}>
        {methods.map((method) => {
          const account = method.account;
          const isBusy = busy !== null;

          return (
            <li key={method.providerId} className={styles.item}>
              <div className={styles.methodInfo}>
                <div className={styles.name}>
                  {method.iconSrc && (
                    <Image
                      src={method.iconSrc}
                      width={24}
                      height={24}
                      alt={method.name}
                      className={styles.icon}
                    />
                  )}
                  <span>{method.name}</span>
                </div>
                <p className={styles.description}>{method.description}</p>
                {method.providerId === 'credential' && (
                  <div className={styles.usernameField}>
                    <BoxInput
                      id="accountAuthUsername"
                      name="accountAuthUsername"
                      autoComplete="username"
                      type="text"
                      label="Логин для входа:"
                      disabled={true}
                      defaultValue={username ?? ''}
                      hideCheckmark={true}
                    />
                  </div>
                )}
                <span className={account ? styles.linked : styles.unlinked}>
                  {account ? 'Привязан' : 'Не привязан'}
                </span>
              </div>

              <div className={styles.actions}>
                {method.providerId === 'credential' ? (
                  account ? (
                    <Button
                      name="Отвязать"
                      type="button"
                      getClick={() => handleUnlink(account, method.name)}
                      loading={busy === `unlink-${account.id}`}
                      disabled={!canUnlink || isBusy}
                    />
                  ) : (
                    <Button
                      name="Задать пароль"
                      type="button"
                      theme="green"
                      getClick={() => setShowPasswordForm((current) => !current)}
                      disabled={isBusy}
                    />
                  )
                ) : account ? (
                  <Button
                    name="Отвязать"
                    type="button"
                    getClick={() => handleUnlink(account, method.name)}
                    loading={busy === `unlink-${account.id}`}
                    disabled={!canUnlink || isBusy}
                  />
                ) : method.providerId === 'vk' || method.providerId === 'yandex' ? (
                  <Button
                    name="Привязать"
                    type="button"
                    theme="green"
                    getClick={() => linkAccount(method.providerId as TLinkableProvider)}
                    loading={busy === `link-${method.providerId}`}
                    disabled={isBusy}
                  />
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      {!canUnlink && (
        <p className={styles.note}>Единственный способ входа нельзя отвязать.</p>
      )}

      {showPasswordForm && (
        <form className={styles.passwordForm} onSubmit={handleSetPassword}>
          <h3 className={styles.subtitle}>Задать пароль</h3>
          <p className={styles.note}>
            {username
              ? `После установки пароля вы сможете входить по логину ${username} и паролю.`
              : 'После установки пароля вы сможете входить по логину и паролю.'}
          </p>
          <BoxInputSimple
            id="newAuthPassword"
            name="newPassword"
            label="Новый пароль:*"
            autoComplete="new-password"
            type="password"
            value={newPassword}
            handlerInput={setNewPassword}
            validationText={passwordError}
            showValidationText={Boolean(passwordError)}
            hideCheckmark={true}
          />
          <BoxInputSimple
            id="repeatAuthPassword"
            name="repeatPassword"
            label="Повторите пароль:*"
            autoComplete="new-password"
            type="password"
            value={repeatPassword}
            handlerInput={setRepeatPassword}
            validationText={passwordError}
            showValidationText={false}
            hideCheckmark={true}
          />
          <div className={styles.actions}>
            <Button
              name="Отмена"
              type="button"
              getClick={() => {
                setShowPasswordForm(false);
                setPasswordError('');
              }}
              disabled={busy === 'password'}
            />
            <Button
              name="Установить пароль"
              type="submit"
              theme="green"
              loading={busy === 'password'}
              disabled={busy !== null}
            />
          </div>
        </form>
      )}
    </Wrapper>
  );
}
