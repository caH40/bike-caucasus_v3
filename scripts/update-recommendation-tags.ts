/* eslint-disable no-console */
/**
 * Ежедневное обновление рекомендательных тегов РСЯ.
 *
 * Запуск:
 *   npm run update:recommendations
 *   npm run update:recommendations -- --dry-run
 *
 * Новостям без recommendUntil проставляет дату публикации + 10 дней,
 * затем обновляет recommendationTag у новостей и чемпионатов/этапов.
 */
import mongoose from 'mongoose';

import { connectToMongo } from '../src/database/mongodb/mongoose';
import { updateRecommendationTags } from '../src/services/RecommendationTags';

async function main() {
  try {
    process.loadEnvFile();
  } catch {
    // Окружение может быть передано снаружи.
  }

  const dryRun = process.argv.includes('--dry-run');
  await connectToMongo();
  const now = new Date();
  const summary = await updateRecommendationTags({ now, dryRun });

  console.log(JSON.stringify({ ...summary, now: summary.now.toISOString(), dryRun }, null, 2));

  await mongoose.disconnect().catch(() => undefined);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
