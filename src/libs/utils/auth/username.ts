import { ObjectId } from 'mongodb';

import { User } from '@/database/mongodb/Models/User';
import type { IUserModel } from '@/types/models.interface';

const MAX_GENERATED_USERNAME_LENGTH = 15;

/**
 * Базовый латинский логин из email. Соответствует ограничениям поля входа:
 * первая буква латинская, всего от 5 до 15 символов.
 */
function getUsernameBase(email: string): string {
  const localPart = email.split('@')[0].toLowerCase();
  let base = localPart
    .replace(/[^a-z0-9._]/g, '')
    .replace(/^[^a-z]+/, '')
    .slice(0, MAX_GENERATED_USERNAME_LENGTH)
    .replace(/[._]+$/, '');

  if (base.length < 5) {
    base = `user_${base}`.slice(0, MAX_GENERATED_USERNAME_LENGTH).replace(/[._]+$/, '');
  }

  return base.length < 5 ? base.padEnd(5, '0') : base;
}

/**
 * Подбирает свободный логин для OAuth-пользователя, у которого не было username.
 */
export async function getAvailableOAuthUsername({
  db,
  email,
  excludeAuthUserId,
}: {
  db: any;
  email: string;
  excludeAuthUserId?: string;
}): Promise<string> {
  const base = getUsernameBase(email);
  const excludedIds = excludeAuthUserId
    ? [
        excludeAuthUserId,
        ...(ObjectId.isValid(excludeAuthUserId) ? [new ObjectId(excludeAuthUserId)] : []),
      ]
    : [];

  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const suffix = attempt === 0 ? '' : String(attempt);
    const candidate = `${base.slice(0, MAX_GENERATED_USERNAME_LENGTH - suffix.length)}${suffix}`;

    const authUserFilter: any = { username: candidate };
    if (excludedIds.length) {
      authUserFilter._id = { $nin: excludedIds };
    }

    const authUserTaken = await db
      .collection('authuser')
      .findOne(authUserFilter, { projection: { _id: 1 } });
    if (authUserTaken) {
      continue;
    }

    const appUserTaken = await db.collection('users').findOne(
      {
        'credentials.username': candidate,
        ...(excludeAuthUserId ? { authUserId: { $ne: excludeAuthUserId } } : {}),
      },
      { projection: { _id: 1 } }
    );
    if (!appUserTaken) {
      return candidate;
    }
  }

  throw new Error(`Не удалось подобрать свободный логин для ${email}.`);
}

/**
 * Фильтр документа authuser по id, который может быть ObjectId или строкой.
 */
export function getAuthUserFilter(authUserId: string): any {
  return { _id: ObjectId.isValid(authUserId) ? new ObjectId(authUserId) : authUserId };
}

/**
 * Синхронизирует логин с прикладной записью User, не затирая пароль.
 */
export async function syncAppUserUsername({
  authUserId,
  username,
}: {
  authUserId: string;
  username: string;
}): Promise<boolean> {
  const appUser = await User.findOne({ authUserId }).lean<IUserModel | null>();
  if (!appUser || appUser.credentials?.username === username) {
    return false;
  }

  await User.updateOne(
    { authUserId },
    {
      $set: {
        credentials: {
          username,
          password: appUser.credentials?.password ?? '',
        },
      },
    }
  );

  return true;
}
