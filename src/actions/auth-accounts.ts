'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';

import { getServerSession } from '@/lib/auth-session';
import { authAccountService } from '@/services/AuthAccount';
import type { ServerResponse } from '@/types/index.interface';

/**
 * Отвязывает способ входа от аккаунта текущего пользователя.
 */
export async function unlinkAuthAccount(accountId: string): Promise<ServerResponse<null>> {
  const session = await getServerSession();

  if (!session?.user) {
    return { data: null, ok: false, message: 'Требуется авторизация.', statusCode: 401 };
  }

  const response = await authAccountService.unlink({
    headers: await headers(),
    accountId,
  });

  if (response.ok) {
    revalidatePath('/account/details');
  }

  return response;
}

/**
 * Добавляет аккаунту возможность входить по логину и паролю.
 */
export async function setAuthAccountPassword(
  newPassword: string
): Promise<ServerResponse<null>> {
  const session = await getServerSession();

  if (!session?.user) {
    return { data: null, ok: false, message: 'Требуется авторизация.', statusCode: 401 };
  }

  const response = await authAccountService.setPassword({
    headers: await headers(),
    newPassword,
  });

  if (response.ok) {
    revalidatePath('/account/details');
  }

  return response;
}
