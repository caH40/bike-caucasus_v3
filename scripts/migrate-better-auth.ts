/* eslint-disable no-console */
/**
 * Перенос существующих пользователей (коллекция users) в Better Auth.
 *
 * Запуск:
 *   npm run migrate:auth
 *
 * Требуется MONGODB в окружении. Скрипт идемпотентный: повторный запуск
 * не создаёт дубли пользователей и аккаунтов.
 *
 * Что делает:
 * 1. Для каждого пользователя приложения находит или создаёт учётную запись Better Auth
 *    (совпадение по email).
 * 2. Заливает bcrypt-хеш пароля в account(providerId='credential', accountId=userId).
 * 3. Заливает привязку соцсети provider.name/provider.id в account.
 * 4. Заполняет users.authUserId — связь с Better Auth.
 * 5. Username из credentials.username переносится в username/displayUsername.
 */
import mongoose from 'mongoose';

import { getAuth } from '../src/lib/auth';
import { connectToMongo } from '../src/database/mongodb/mongoose';
import { User } from '../src/database/mongodb/Models/User';

type TLegacyUser = {
  _id: unknown;
  id?: number;
  email?: string;
  emailConfirm?: boolean;
  image?: string;
  imageFromProvider?: boolean;
  credentials?: { username?: string; password?: string } | null;
  provider?: { name?: string; id?: string; image?: string } | null;
  person?: { firstName?: string; lastName?: string };
  authUserId?: string;
};

function getDisplayName(user: TLegacyUser): string {
  const name = [user.person?.firstName, user.person?.lastName].filter(Boolean).join(' ').trim();
  return name || user.credentials?.username || (user.email ?? '').split('@')[0] || 'user';
}

function getImage(user: TLegacyUser): string | undefined {
  return user.imageFromProvider ? user.provider?.image ?? user.image : user.image;
}

async function main() {
  await connectToMongo();

  const auth = await getAuth();
  const ctx = await auth.$context;
  const legacyUsers = await User.find({}).lean<TLegacyUser[]>();

  const stats = {
    total: legacyUsers.length,
    authUsersCreated: 0,
    authUsersFound: 0,
    credentialAccountsCreated: 0,
    oauthAccountsCreated: 0,
    linked: 0,
    skippedNoEmail: 0,
    skipped: 0,
    errors: 0,
  };

  for (const legacy of legacyUsers) {
    const email = legacy.email?.trim().toLowerCase();

    if (!email) {
      stats.skippedNoEmail++;
      console.log(`SKIP (нет email): users._id=${String(legacy._id)}`);
      continue;
    }

    try {
      let authUser = (await ctx.internalAdapter.findUserByEmail(email))?.user;

      if (!authUser) {
        const provisioningSource = legacy.provider?.name
          ? {
              method: 'oauth' as const,
              oauth: { providerId: legacy.provider.name.toLowerCase() },
            }
          : { method: 'email-password' as const };

        authUser = await ctx.internalAdapter.createUser(
          {
            email,
            name: getDisplayName(legacy),
            emailVerified: !!legacy.emailConfirm,
            image: getImage(legacy),
            username: legacy.credentials?.username?.toLowerCase(),
            displayUsername: legacy.credentials?.username,
          },
          provisioningSource
        );
        stats.authUsersCreated++;
      } else {
        stats.authUsersFound++;

        // Дозаполняем username, если его не было (для входа по логину).
        if (legacy.credentials?.username && !(authUser as { username?: string }).username) {
          await ctx.internalAdapter.updateUser(authUser.id, {
            username: legacy.credentials.username.toLowerCase(),
            displayUsername: legacy.credentials.username,
          });
        }
      }

      const accounts = await ctx.internalAdapter.findAccounts(authUser.id);

      if (legacy.credentials?.password) {
        const hasCredential = accounts.some((a) => a.providerId === 'credential');

        if (!hasCredential) {
          await ctx.internalAdapter.createAccount({
            userId: authUser.id,
            providerId: 'credential',
            accountId: authUser.id,
            password: legacy.credentials.password,
          });
          stats.credentialAccountsCreated++;
        }
      }

      if (legacy.provider?.name && legacy.provider?.id) {
        const providerId = legacy.provider.name.toLowerCase();
        const hasProvider = accounts.some(
          (a) => a.providerId === providerId && a.accountId === legacy.provider?.id
        );

        if (!hasProvider) {
          await ctx.internalAdapter.createAccount({
            userId: authUser.id,
            providerId,
            accountId: legacy.provider.id,
          });
          stats.oauthAccountsCreated++;
        }
      }

      if (legacy.authUserId !== authUser.id) {
        await User.updateOne({ _id: legacy._id }, { $set: { authUserId: authUser.id } });
        stats.linked++;
      }
    } catch (error) {
      stats.errors++;
      console.error(`ERROR users._id=${String(legacy._id)} email=${email}:`, error);
    }
  }

  console.log('--- Миграция пользователей в Better Auth завершена ---');
  console.log(JSON.stringify(stats, null, 2));

  await mongoose.disconnect().catch(() => undefined);
  process.exit(stats.errors > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
