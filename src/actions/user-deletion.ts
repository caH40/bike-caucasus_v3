'use server';

import { revalidatePath } from 'next/cache';

import { getServerSession } from '@/lib/auth-session';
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
