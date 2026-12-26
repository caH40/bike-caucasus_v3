import { connectToMongo } from '@/database/mongodb/mongoose';
import { millisecondsInDay } from '@/constants/date';
import { errorLogger } from '@/errors/error';
import { updateRecommendationTags } from '@/services/RecommendationTags';

type TRecommendationSchedulerGlobal = typeof globalThis & {
  __bikeCaucasusRecommendationSchedulerStarted?: boolean;
};

/**
 * Запускает обновление рекомендательных тегов при старте сервера и раз в сутки.
 */
export function startRecommendationTagsScheduler(): void {
  const globalState = globalThis as TRecommendationSchedulerGlobal;
  if (globalState.__bikeCaucasusRecommendationSchedulerStarted) {
    return;
  }
  globalState.__bikeCaucasusRecommendationSchedulerStarted = true;

  const run = async () => {
    try {
      await connectToMongo();
      await updateRecommendationTags();
    } catch (error) {
      await errorLogger(error);
    }
  };

  void run();

  const timer = setInterval(() => {
    void run();
  }, millisecondsInDay);
  timer.unref?.();
}
