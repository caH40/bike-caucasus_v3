'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { authClient } from '@/lib/auth-client';
import { logAuthFailureAction } from '@/actions/auth-error';
import { getOAuthErrorCallbackUrl } from '@/constants/auth-accounts';
import Button from '../UI/Button/Button';
import styles from './AuthProviderBlock.module.css';

type Props = {
  callbackUrl: string;
};

/**
 * Блок кнопок входа через сервисы аутентификации (Better Auth).
 */
export default function AuthProviderBlock({ callbackUrl }: Props) {
  const [loadingProvider, setLoadingProvider] = useState<'yandex' | 'vk' | null>(null);

  const getAuth = async (provider: 'yandex' | 'vk') => {
    try {
      setLoadingProvider(provider);

      const { error } = await authClient.signIn.social({
        provider,
        callbackURL: callbackUrl,
        errorCallbackURL: getOAuthErrorCallbackUrl(provider, callbackUrl),
      });

      if (error) {
        const authError = error as { code?: string; status?: number; statusCode?: number };
        const statusCode =
          typeof authError.statusCode === 'number'
            ? authError.statusCode
            : typeof authError.status === 'number'
              ? authError.status
              : undefined;

        void logAuthFailureAction({
          type: 'oauth',
          stage: 'oauth-sign-in-start',
          provider,
          message: error.message || 'Ошибка при аутентификации через сервис',
          code: authError.code,
          statusCode,
        });
        toast.error(error.message || 'Ошибка при аутентификации через сервис');
        setLoadingProvider(null);
      }
    } catch {
      void logAuthFailureAction({
        type: 'oauth',
        stage: 'oauth-sign-in-start',
        provider,
        message: 'Сетевая ошибка при переходе к провайдеру',
      });
      toast.error('Ошибка при аутентификации через сервис');
      setLoadingProvider(null);
    }
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.buttons}>
        <Button
          name="yandex"
          iconSrc="/images/icons/yandex.svg"
          getClick={() => getAuth('yandex')}
          size={20}
          loading={loadingProvider === 'yandex'}
        />
        <Button
          name="vk"
          iconSrc="/images/icons/vk.svg"
          getClick={() => getAuth('vk')}
          size={20}
          loading={loadingProvider === 'vk'}
        />
      </div>
    </div>
  );
}
