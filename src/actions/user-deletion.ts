'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

import { getServerSession } from '@/lib/auth-session';
import { getAuth } from '@/lib/auth';
import { errorLogger } from '@/errors/error';
import { userDeletionService } from '@/services/UserDeletion';
import type { ServerResponse } from '@/types/index.interface';
import type {
  TUserDeletionPreview,
  TUserDeletionResult,
} from '@/types/user-deletion';

async function getAdminId(): Promise<number | null> {
  const session = await getServerSession();

  if (!session?.user || session.user.role.name !== 'admin') {
    return null;
  }

  return session.user.id;
}

async function clearSessionCookies(): Promise<void> {
  try {
    const cookieStore = await cookies();
    const auth = await getAuth();
    const ctx = await auth.$context;
    cookieStore.delete(ctx.authCookies.sessionToken.name);
    cookieStore.delete(ctx.authCookies.sessionData.name);
  } catch (error) {
    await errorLogger(error);
  }
}

/**
 * Проверяет связанные с пользователем данные до удаления учётной записи.
 */
export async function previewUserDeletion(
  userId: number
): Promise<ServerResponse<TUserDeletionPreview>> {
  const adminId = await getAdminId();

  if (!adminId) {
    return { data: null, ok: false, message: 'Доступно только администратору.', statusCode: 403 };
  }
  if (!Number.isInteger(userId) || userId <= 0) {
    return { data: null, ok: false, message: 'Некорректный id пользователя.', statusCode: 400 };
  }

  return userDeletionService.preview({ userId, adminId });
}

/**
 * Удаляет учётную запись пользователя и обезличивает связанные данные.
 */
export async function deleteUserAccount(
  userId: number
): Promise<ServerResponse<TUserDeletionResult>> {
  const adminId = await getAdminId();

  if (!adminId) {
    return { data: null, ok: false, message: 'Доступно только администратору.', statusCode: 403 };
  }
  if (!Number.isInteger(userId) || userId <= 0) {
    return { data: null, ok: false, message: 'Некорректный id пользователя.', statusCode: 400 };
  }

  const response = await userDeletionService.deleteAccount({ userId, adminId });

  if (response.ok) {
    revalidatePath('/', 'layout');
  }

  return response;
}

/**
 * Проверяет последствия удаления собственного профиля текущим пользователем.
 */
export async function previewOwnAccountDeletion(): Promise<
  ServerResponse<TUserDeletionPreview>
> {
  const session = await getServerSession();

  if (!session?.user) {
    return { data: null, ok: false, message: 'Требуется вход в аккаунт.', statusCode: 401 };
  }

  return userDeletionService.previewOwn({ userId: session.user.id });
}

/**
 * Удаляет собственный профиль после подтверждения вводом логина.
 */
export async function deleteOwnAccount(
  usernameConfirmation: string
): Promise<ServerResponse<TUserDeletionResult>> {
  const session = await getServerSession();

  if (!session?.user) {
    return { data: null, ok: false, message: 'Требуется вход в аккаунт.', statusCode: 401 };
  }

  const response = await userDeletionService.deleteOwnAccount({
    userId: session.user.id,
    usernameConfirmation,
  });

  if (response.ok) {
    await clearSessionCookies();
    revalidatePath('/', 'layout');
  }

  return response;
}
