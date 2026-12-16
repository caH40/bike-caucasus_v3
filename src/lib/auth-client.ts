'use client';

import { createAuthClient } from 'better-auth/react';
import { usernameClient } from 'better-auth/client/plugins';

/**
 * Клиент Better Auth для браузера.
 * baseURL не обязателен — запросы идут на текущий origin (/api/auth/*).
 */
export const authClient = createAuthClient({
  plugins: [usernameClient()],
});

export type TAuthClient = typeof authClient;

/**
 * Тип пользователя в той форме, которую ожидают компоненты приложения.
 * Better Auth отдаёт стандартные поля, а роль/публичный id подтягиваются на
 * сервере и доступны в сессии.
 */
export type TClientSessionUser = {
  id: string;
  idDB?: string;
  email: string;
  name: string;
  image?: string | null;
  role?: { name: string; description: string; permissions: string[] };
  authUserId?: string;
};
