/**
 * Серверные задачи, запускаемые один раз при старте процесса Next.js.
 */
export async function register() {
  if (
    process.env.NEXT_RUNTIME !== 'nodejs' ||
    process.env.NODE_ENV !== 'production' ||
    process.env.NEXT_PHASE === 'phase-production-build'
  ) {
    return;
  }

  const { startRecommendationTagsScheduler } = await import(
    './libs/utils/recommendation-scheduler'
  );
  startRecommendationTagsScheduler();
}
