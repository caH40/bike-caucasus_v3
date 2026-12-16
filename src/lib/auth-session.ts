'use server';

import { headers } from 'next/headers';

import { getAppSession } from './auth';
import type { TAppSessionUser } from './auth';

export type TServerSession = {
  user: TAppSessionUser;
  expires?: string;
};

/**
 * Получение сессии Better Auth на сервере.
 * Возвращает обёртку с данными прикладной записи User.
 */
export async function getServerSession(): Promise<TServerSession | null> {
  const requestHeaders = await headers();
  return getAppSession(requestHeaders);
}

export async function getSessionSafe() {
  try {
    return await getServerSession();
  } catch {
    return null;
  }
}
