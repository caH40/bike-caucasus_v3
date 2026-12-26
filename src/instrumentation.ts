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

/**
 * Логирует ошибки, которые Next.js перехватывает до/вне кода приложения:
 * ограничения размера тела запроса, сбои рендера и т.п.
 */
export async function onRequestError(
  error: unknown,
  request: Readonly<{ path: string; method: string; headers: NodeJS.Dict<string | string[]> }>,
  context: Readonly<{
    routerKind: string;
    routePath: string;
    routeType: string;
    renderSource?: string;
    revalidateReason?: string;
  }>
) {
  if (
    process.env.NEXT_RUNTIME !== 'nodejs' ||
    process.env.NODE_ENV !== 'production' ||
    process.env.NEXT_PHASE === 'phase-production-build'
  ) {
    return;
  }

  const { errorLogger } = await import('./errors/error');
  await errorLogger(error, {
    caller: 'next.onRequestError',
    path: request.path,
    rawParams: {
      method: request.method,
      ...context,
    },
  });
}
