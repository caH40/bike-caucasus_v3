import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { getAppSession } from '@/lib/auth';

/**
 * Защита приватных маршрутов (/admin, /account, /moderation).
 *
 * Важно: Proxy в Next.js 16 не является границей авторизации — окончательные
 * проверки прав выполняются в Server Actions и сервисах. Здесь — только
 * оптимистичная проверка сессии и редирект.
 */
export default async function proxy(req: NextRequest) {
  const session = await getAppSession(req.headers);

  if (!session?.user) {
    return NextResponse.redirect(
      new URL(`/auth/login?callbackUrl=${encodeURIComponent(req.nextUrl.pathname)}`, req.url)
    );
  }

  const userPermissions = session.user.role?.permissions ?? [];

  // Для admin открыты все маршруты.
  if (userPermissions.includes('all')) {
    return NextResponse.next();
  }

  const pathname = req.nextUrl.pathname;

  // Проверка пути с динамическими маршрутами.
  const path = paths.find((p) => {
    if (p.path.includes('[urlSlug]')) {
      const regex = new RegExp(`^${p.path.replace(/\[urlSlug\]/g, '[\\w-]+')}$`);
      return regex.test(pathname);
    }

    return p.path === pathname;
  });

  if (!path) {
    return NextResponse.redirect(new URL('/auth/login/access-denied', req.url));
  }

  // Проверка разрешений.
  const hasPermission = path.permission.some((p) => userPermissions.includes(p));

  if (!hasPermission) {
    return NextResponse.redirect(new URL('/auth/login/access-denied', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin',
    '/admin/(.*)',
    '/account',
    '/account/(.*)',
    '/moderation',
    '/moderation/(.*)',
  ],
};

// Обновлённый список путей с поддержкой динамических маршрутов.
const paths = [
  {
    path: '/moderation',
    permission: ['moderation'],
  },
  {
    path: '/moderation/news/create',
    permission: ['moderation.news.create'],
  },
  {
    path: '/moderation/news/edit',
    permission: ['moderation.news.edit'],
  },
  {
    path: '/moderation/news/edit/[urlSlug]',
    permission: ['moderation.news.edit'],
  },
  {
    path: '/moderation/news/list',
    permission: ['moderation.news.list'],
  },
  // Доступ к маршрутам
  {
    path: '/moderation/trails',
    permission: ['moderation.trails'],
  },
  {
    path: '/moderation/trails/create',
    permission: ['moderation.trails.create'],
  },
  {
    path: '/moderation/trails/edit',
    permission: ['moderation.trails.edit'],
  },
  {
    path: '/moderation/trails/edit/[urlSlug]',
    permission: ['moderation.trails.edit'],
  },
  {
    path: '/moderation/trails/list',
    permission: ['moderation.trails.list'],
  },
  // Доступ к чемпионатам.
  {
    path: '/moderation/championship',
    permission: ['moderation.championship'],
  },
  {
    path: '/moderation/championship/create',
    permission: ['moderation.championship.create'],
  },
  {
    path: '/moderation/championship/edit',
    permission: ['moderation.championship.edit'],
  },
  {
    path: '/moderation/championship/edit/[urlSlug]',
    permission: ['moderation.championship.edit'],
  },
  {
    path: '/moderation/championship/list',
    permission: ['moderation.championship.list'],
  },
  {
    path: '/moderation/championship/protocol',
    permission: ['moderation.championship.protocol'],
  },
  {
    path: '/moderation/championship/protocol/[urlSlug]',
    permission: ['moderation.championship.protocol'],
  },
  {
    path: '/moderation/championship/protocol/[urlSlug]/[urlSlug]',
    permission: ['moderation.championship.protocol'],
  },
  {
    path: '/moderation/championship/race-points-tables',
    permission: ['moderation.championship'],
  },
  {
    path: '/moderation/organizer',
    permission: ['moderation.organizer'],
  },
  {
    path: '/moderation/organizer/create',
    permission: ['moderation.organizer.create'],
  },
  {
    path: '/moderation/organizer/edit',
    permission: ['moderation.organizer.edit'],
  },
  {
    path: '/moderation/camps',
    permission: ['moderation.organizer'],
  },
  {
    path: '/moderation/camps/create',
    permission: ['moderation.organizer'],
  },
  {
    path: '/moderation/camps/edit/[urlSlug]',
    permission: ['moderation.organizer'],
  },
  {
    path: '/account',
    permission: ['authorized'],
  },
  {
    path: '/account/profile',
    permission: ['authorized'],
  },
  {
    path: '/account/team',
    permission: ['authorized'],
  },
  {
    path: '/account/details',
    permission: ['authorized'],
  },
  {
    path: '/account/services-and-finances',
    permission: ['authorized'],
  },
  {
    path: '/account/services-and-finances/competition-slots',
    permission: ['authorized'],
  },
  {
    path: '/account/services-and-finances/transaction-history',
    permission: ['authorized'],
  },
  {
    path: '/account/services-and-finances/site-services',
    permission: ['authorized'],
  },
  {
    path: '/admin',
    permission: ['admin'],
  },
  {
    path: '/admin/users',
    permission: ['admin'],
  },
  {
    path: '/admin/logs/moderators',
    permission: ['admin'],
  },
  {
    path: '/admin/logs/errors',
    permission: ['admin'],
  },
];
