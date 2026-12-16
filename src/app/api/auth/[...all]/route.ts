import { toNextJsHandler } from 'better-auth/next-js';

import { getAuth } from '@/lib/auth';

/**
 * Обработчики всех эндпоинтов Better Auth: /api/auth/sign-in, /api/auth/sign-up,
 * /api/auth/callback/vk, /api/auth/callback/yandex, /api/auth/get-session и т.д.
 */
export const { GET, POST } = toNextJsHandler({
  handler: async (request: Request) => (await getAuth()).handler(request),
});
