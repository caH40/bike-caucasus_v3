'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { authClient } from '@/lib/auth-client';
import { getOAuthErrorCallbackUrl } from '@/constants/auth-accounts';
import Button from '@/components/UI/Button/Button';
import styles from './OAuthRegistrationConfirm.module.css';

type Props = {
  provider: 'vk' | 'yandex';
  callbackUrl: string;
};

/**
 * Кнопка подтверждения регистрации нового аккаунта через выбранный сервис.
 */
export default function OAuthRegistrationConfirm({ provider, callbackUrl }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegistration = async () => {
    setLoading(true);
    setError('');

    try {
      const { error: authError } = await authClient.signIn.social({
        provider,
        callbackURL: callbackUrl,
        errorCallbackURL: getOAuthErrorCallbackUrl(provider, callbackUrl),
        requestSignUp: true,
      });

      if (authError) {
        const message = 'Не удалось начать регистрацию. Попробуйте ещё раз.';
        setError(message);
        toast.error(message);
        setLoading(false);
      }
    } catch {
      const message = 'Не удалось начать регистрацию. Попробуйте ещё раз.';
      setError(message);
      toast.error(message);
      setLoading(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      <Button
        name="Регистрация"
        type="button"
        getClick={handleRegistration}
        loading={loading}
      />
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
