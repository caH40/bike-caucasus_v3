import bcrypt from 'bcryptjs';
import { MongoClient, ObjectId, type Db } from 'mongodb';
import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { customSession } from 'better-auth/plugins';
import { genericOAuth, yandex } from 'better-auth/plugins/generic-oauth';
import { username } from 'better-auth/plugins/username';

import { connectToMongo } from '@/database/mongodb/mongoose';
import { User } from '@/Models/User';
import { Role } from '@/database/mongodb/Models/Role';
import { getNextSequenceValue } from '@/services/sequence';
import { isDeliverableEmail, mailService } from '@/services/mail/nodemailer';
import { getAuthAccountName } from '@/constants/auth-accounts';
import { errorLogger } from '@/errors/error';
import {
  getAuthUserFilter,
  getAvailableOAuthUsername,
} from '@/libs/utils/auth/username';
import type { IUserModel, TRoleModel } from '@/types/models.interface';

type TAppRole = {
  name: string;
  description: string;
  permissions: string[];
};

function getBaseUrl(): string {
  return process.env.BETTER_AUTH_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000';
}

/**
 * Проверка пароля: поддерживает bcrypt-хеши существующих пользователей
 * (перенесённые из next-auth) и scrypt-хеши Better Auth.
 */
async function verifyPasswordHash({
  hash,
  password,
}: {
  hash: string;
  password: string;
}): Promise<boolean> {
  if (hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$')) {
    return bcrypt.compare(password, hash);
  }

  const { verifyPassword } = await import('@better-auth/utils/password');
  return verifyPassword(hash, password);
}

/**
 * Хеширование пароля. Используем bcrypt для совместимости с существующей БД.
 */
async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

/**
 * Создание связанной записи в основной коллекции приложения (User).
 * Без неё страницы и экшены, ожидающие публичный id и роль, работать не будут.
 */
async function provisionAppUser(user: {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
  username?: string | null;
  emailVerified?: boolean;
}): Promise<{ created: boolean }> {
  const existing = await User.findOne({
    isDeleted: { $ne: true },
    $or: [{ authUserId: user.id }, { email: user.email.toLowerCase() }],
  });

  if (existing) {
    if (!existing.authUserId) {
      await User.updateOne({ _id: existing._id }, { $set: { authUserId: user.id } });
    }
    return { created: false };
  }

  const roleUser = await Role.findOne({ name: 'user' }, { _id: true }).lean<{
    _id: object;
  }>();

  if (!roleUser) {
    throw new Error('Не найдена роль пользователя user для регистрации пользователя.');
  }

  const id = await getNextSequenceValue('user');
  const username = user.username || user.name || user.email.split('@')[0];

  await User.create({
    id,
    email: user.email.toLowerCase(),
    emailConfirm: !!user.emailVerified,
    role: roleUser._id,
    imageFromProvider: !!user.image,
    image: user.image ?? undefined,
    person: { firstName: user.name ?? '' },
    credentials: { username: username.toLowerCase(), password: '' },
    authUserId: user.id,
  });

  return { created: true };
}

/**
 * Поиск записи приложения по пользователю Better Auth.
 * Возвращает данные, которые нужны сессии и клиентским компонентам.
 */
async function findAppUser(authUserId: string, email: string): Promise<{
  appId: number;
  idDB: string;
  role: TAppRole;
  image?: string | null;
  email: string;
} | null> {
  const userDB = await User.findOne({
    isDeleted: { $ne: true },
    $or: [{ authUserId }, { email: email.toLowerCase() }],
  })
    .populate({ path: 'role', select: ['name', 'description', 'permissions'] })
    .lean<Omit<IUserModel, 'role'> & { role: TRoleModel | null; authUserId?: string }>();

  if (!userDB) {
    return null;
  }

  const image = userDB.imageFromProvider
    ? userDB.provider?.image ?? userDB.image
    : userDB.image;

  return {
    appId: userDB.id,
    idDB: String(userDB._id),
    role: {
      name: userDB.role?.name ?? 'user',
      description: userDB.role?.description ?? '',
      permissions: userDB.role?.permissions ?? [],
    },
    image,
    email: userDB.email,
  };
}

/**
 * Имя пользователя для писем.
 */
function getUsername(name: string | null | undefined, email: string): string {
  return name || email.split('@')[0];
}

/**
 * Создание экземпляра Better Auth. Вызывается после connectToMongo().
 */
function createAuth({ client, db }: { client: MongoClient; db: Db }) {
  return betterAuth({
    baseURL: getBaseUrl(),
    secret: process.env.BETTER_AUTH_SECRET || process.env.NEXTAUTH_SECRET,
    onAPIError: {
      errorURL: '/auth/login/access-denied',
    },
    database: mongodbAdapter(db, {
      client,
      // MongoDB может быть без replica set — транзакции отключены.
      transaction: false,
    }),
    user: {
      modelName: 'authuser',
    },
    session: {
      modelName: 'authsession',
    },
    account: {
      modelName: 'authaccount',
      // Пользователи, входившие через Яндекс/VK до миграции, связываются по email.
      accountLinking: {
        enabled: true,
        // Не привязываем новый способ входа автоматически по совпадению email:
        // только явное действие из настроек аккаунта после входа доступным способом.
        disableImplicitLinking: true,
        trustedProviders: ['yandex', 'vk', 'email-password'],
      },
    },
    verification: {
      modelName: 'authverification',
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      autoSignIn: false,
      minPasswordLength: 6,
      maxPasswordLength: 128,
      password: {
        hash: hashPassword,
        verify: verifyPasswordHash,
      },
      sendResetPassword: async ({ user, token }) => {
        try {
          await mailService({
            target: 'resetPassword',
            email: user.email,
            auth: {
              token,
              username: getUsername(user.name, user.email),
            },
          });
        } catch (error) {
          errorLogger(error);
        }
      },
      resetPasswordTokenExpiresIn: 60 * 60 * 72,
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: false,
      autoSignInAfterVerification: false,
      expiresIn: 60 * 60 * 72,
      sendVerificationEmail: async ({ user, token }) => {
        try {
          await mailService({
            target: 'registration',
            email: user.email,
            auth: {
              token,
              username: getUsername(user.name, user.email),
            },
          });
        } catch (error) {
          errorLogger(error);
        }
      },
    },
    socialProviders: {
      vk: {
        clientId: process.env.VK_CLIENT_ID!,
        clientSecret: process.env.VK_CLIENT_SECRET!,
        // Новый аккаунт создаётся только после явного подтверждения регистрации.
        disableImplicitSignUp: true,
        // VK может не вернуть email (если доступ «Почта» не включён в кабинете
        // VK ID). Better Auth требует email для пользователя, поэтому подставляем
        // нерабочий placeholder на основе стабильного user_id.
        mapProfileToUser: (profile) => ({
          email: profile.user.email ?? `vk-${profile.user.user_id}@vk.placeholder.invalid`,
        }),
      },
    },
    plugins: [
      username({
        minUsernameLength: 3,
        maxUsernameLength: 30,
      }),
      genericOAuth({
        config: [
          {
            ...yandex({
              clientId: process.env.YANDEX_CLIENT_ID!,
              clientSecret: process.env.YANDEX_CLIENT_SECRET!,
            }),
            // Новый аккаунт создаётся только после явного подтверждения регистрации.
            disableImplicitSignUp: true,
            // Российский домен использует ту же сессию Яндекс ID, что и сайты Яндекса в зоне .ru.
            authorizationUrl: 'https://oauth.yandex.ru/authorize',
            tokenUrl: 'https://oauth.yandex.ru/token',
            // Всегда показывать выбор аккаунта, даже если пользователь уже авторизован в Яндекс ID.
            authorizationUrlParams: { force_confirm: 'yes' },
          },
        ],
      }),
      customSession(async ({ user, session }) => {
        const appUser = await findAppUser(user.id, user.email);

        return {
          user: {
            ...user,
            appId: appUser?.appId ?? null,
            idDB: appUser?.idDB ?? null,
            role: appUser?.role ?? null,
            image: appUser?.image ?? user.image,
          },
          session,
        };
      }),
    ],
    databaseHooks: {
      account: {
        create: {
          after: async (account) => {
            // Почта из соцсетей считается подтверждённой (как было в next-auth).
            if (account.providerId !== 'credential') {
              await User.updateOne(
                { authUserId: account.userId },
                { $set: { emailConfirm: true } }
              ).catch((error) => errorLogger(error));

              try {
                const authUser = await db
                  .collection('authuser')
                  .findOne(getAuthUserFilter(account.userId), {
                    projection: { email: 1, username: 1 },
                  });
                const email = String(authUser?.email ?? '').toLowerCase();

                if (isDeliverableEmail(email)) {
                  const accountUserId = ObjectId.isValid(account.userId)
                    ? new ObjectId(account.userId)
                    : account.userId;
                  const accountsCount = await db
                    .collection('authaccount')
                    .countDocuments({ userId: accountUserId });

                  await mailService({
                    target:
                      accountsCount === 1 ? 'oauthRegistration' : 'authAccountLinked',
                    email,
                    additional: {
                      providerName: getAuthAccountName(account.providerId),
                      username:
                        typeof authUser?.username === 'string'
                          ? authUser.username
                          : undefined,
                    },
                  });
                }
              } catch (error) {
                await errorLogger(error);
              }
            }
          },
        },
      },
      user: {
        create: {
          after: async (user) => {
            try {
              let username = (user as unknown as { username?: string }).username;

              // OAuth-провайдеры не передают username. Создаём его из email,
              // чтобы после установки пароля работал вход по логину.
              if (!username) {
                try {
                  username = await getAvailableOAuthUsername({
                    db,
                    email: user.email,
                    excludeAuthUserId: user.id,
                  });
                  await db.collection('authuser').updateOne(getAuthUserFilter(user.id), {
                    $set: { username, displayUsername: username },
                  });
                } catch (error) {
                  await errorLogger(error);
                }
              }

              const { created } = await provisionAppUser({
                id: user.id,
                email: user.email,
                name: user.name,
                image: user.image,
                username,
                emailVerified: user.emailVerified,
              });

              if (created) {
                await mailService({
                  email: 'support@bike-caucasus.ru',
                  target: 'newUser',
                  additional: {
                    person: {
                      username:
                        username ||
                        user.name ||
                        user.email.split('@')[0],
                      email: user.email.toLowerCase(),
                    },
                    provider: 'credentials',
                  },
                });
              }
            } catch (error) {
              errorLogger(error);
            }
          },
        },
      },
    },
  });
}

type TAuth = ReturnType<typeof createAuth>;

let authPromise: Promise<TAuth> | null = null;
let authMongoClientPromise: Promise<MongoClient> | null = null;

async function getAuthMongoClient(): Promise<MongoClient> {
  if (!authMongoClientPromise) {
    const mongoUrl = process.env.MONGODB;
    if (!mongoUrl) {
      throw new Error('Нет данных с env');
    }

    const client = new MongoClient(mongoUrl, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 10000,
    });

    authMongoClientPromise = client.connect().catch((error) => {
      authMongoClientPromise = null;
      throw error;
    });
  }

  return authMongoClientPromise;
}

/**
 * Ленивый доступ к Better Auth: сначала подключаем MongoDB (Mongoose),
 * затем создаём экземпляр с реальным Db.
 */
export async function getAuth(): Promise<TAuth> {
  if (!authPromise) {
    authPromise = (async () => {
      await connectToMongo();
      const client = await getAuthMongoClient();
      return createAuth({ client, db: client.db() });
    })().catch((error) => {
      authPromise = null;
      throw error;
    });
  }

  return authPromise;
}

/**
 * БД того же MongoDB-драйвера, что использует Better Auth.
 * Нужна для служебных операций с authuser без смешивания версий bson.
 */
export async function getAuthDatabase(): Promise<Db> {
  await getAuth();
  const client = await getAuthMongoClient();
  return client.db();
}

/**
 * Получение сессии Better Auth с данными основной коллекции User.
 * Возвращает данные в формате, с которым работают страницы и экшены приложения.
 */
export async function getAppSession(headers: Headers) {
  const authInstance = await getAuth();
  const session = await authInstance.api.getSession({ headers });

  if (!session) {
    return null;
  }

  const authUser = session.user as typeof session.user & {
    appId?: number | null;
    idDB?: string | null;
    role?: TAppRole | null;
  };

  // Если кастомная сессия не обогатила данные прикладной записи — ищем её сами.
  const appUser =
    authUser.appId != null && authUser.idDB
      ? {
          appId: authUser.appId,
          idDB: authUser.idDB,
          role: authUser.role ?? { name: 'user', description: '', permissions: [] },
          image: authUser.image,
        }
      : await findAppUser(authUser.id, authUser.email);

  if (!appUser) {
    return null;
  }

  return {
    user: {
      id: appUser.appId,
      idDB: appUser.idDB,
      email: authUser.email,
      name: authUser.name,
      image: appUser.image ?? undefined,
      provider: 'credentials',
      role: appUser.role ?? { name: 'user', description: '', permissions: [] },
      authUserId: authUser.id,
    },
    expires: session.session.expiresAt.toISOString(),
  };
}

export type TAppSession = NonNullable<Awaited<ReturnType<typeof getAppSession>>>;
export type TAppSessionUser = TAppSession['user'];
