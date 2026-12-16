'use client';

import { useEffect } from 'react';

import { authClient } from '@/lib/auth-client';
import type { TSessionUser } from '@/types/index.interface';

type TAppClientSession = {
  user: TSessionUser;
  expires?: string;
};

type TAppSessionStatus = 'loading' | 'authenticated' | 'unauthenticated';

/**
 * Обёртка над Better Auth useSession с API, совместимым с next-auth.
 * Возвращает { data: { user }, status } в привычном компонентам формате.
 */
export function useAppSession(): {
  data: TAppClientSession | null;
  status: TAppSessionStatus;
  update: () => Promise<void>;
  refetch: () => Promise<void>;
} {
  const { data, isPending, refetch } = authClient.useSession();

  const authUser = data?.user as unknown as
    | {
        id: string;
        email: string;
        name: string;
        image?: string | null;
        appId?: number | null;
        idDB?: string | null;
        role?: TSessionUser['role'];
      }
    | undefined;

  const user: TSessionUser | undefined =
    authUser?.appId != null && authUser.idDB
      ? {
          id: authUser.appId,
          idDB: authUser.idDB,
          email: authUser.email,
          name: authUser.name,
          image: authUser.image,
          role: authUser.role ?? { name: 'user', description: '', permissions: [] },
          provider: 'credentials',
          authUserId: authUser.id,
        }
      : undefined;

  const status: TAppSessionStatus = isPending
    ? 'loading'
    : user
      ? 'authenticated'
      : 'unauthenticated';

  return {
    data: user
      ? { user, expires: (data?.session?.expiresAt as Date | undefined)?.toISOString() }
      : null,
    status,
    update: refetch,
    refetch,
  };
}

/**
 * Обновление данных сессии Better Auth после изменения профиля.
 */
export function useRefreshSession() {
  const { refetch } = authClient.useSession();
  useEffect(() => {
    // Хук-заглушка: на клиенте достаточно вызвать refetch вручную.
  }, []);
  return refetch;
}
