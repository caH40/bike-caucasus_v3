/* eslint-disable no-console */
/**
 * Заполняет username для существующих OAuth-аккаунтов, созданных без него.
 *
 * Запуск:
 *   npm run backfill:usernames
 *
 * Скрипт идемпотентный: аккаунты с уже заданным username не изменяются.
 * Новый логин проверяется на уникальность в authuser и users.
 */
import mongoose from 'mongoose';

import { getAuth, getAuthDatabase } from '../src/lib/auth';
import {
  getAuthUserFilter,
  getAvailableOAuthUsername,
  syncAppUserUsername,
} from '../src/libs/utils/auth/username';

async function main() {
  try {
    process.loadEnvFile();
  } catch {
    // Окружение может быть передано снаружи.
  }

  await getAuth();
  const db = await getAuthDatabase();

  let updated = 0;
  let synchronized = 0;
  let skipped = 0;
  const authUsers = await db
    .collection('authuser')
    .find({}, { projection: { _id: 1, email: 1, username: 1 } })
    .toArray();

  for (const authUser of authUsers) {
    const authUserId = String(authUser._id);
    const email = String(authUser.email ?? '').trim().toLowerCase();

    try {
      let username = String(authUser.username ?? '');

      if (!username) {
        if (!email) {
          skipped += 1;
          console.log(`SKIP (нет email): authuser._id=${authUserId}`);
          continue;
        }

        username = await getAvailableOAuthUsername({
          db,
          email,
          excludeAuthUserId: authUserId,
        });
        const result = await db.collection('authuser').updateOne(getAuthUserFilter(authUserId), {
          $set: { username, displayUsername: username },
        });

        if (!result.modifiedCount) {
          skipped += 1;
          continue;
        }

        updated += 1;
        console.log(`OK username: ${email} → ${username}`);
      }

      if (await syncAppUserUsername({ authUserId, username })) {
        synchronized += 1;
      }
    } catch (error) {
      console.error(`ERROR authuser._id=${authUserId} email=${email}:`, error);
      skipped += 1;
    }
  }

  console.log(
    `Создано username: ${updated}; синхронизировано с User: ${synchronized}; пропущено: ${skipped}.`
  );
  await mongoose.disconnect().catch(() => undefined);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
