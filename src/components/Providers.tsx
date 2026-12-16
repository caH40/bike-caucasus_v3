'use client';

/**
 * Обертка для провайдеров приложения.
 *
 * Сессия теперь хранится в cookie Better Auth и читается через `useSession`
 * из `@/lib/auth-client` — глобальный SessionProvider next-auth больше не нужен.
 */
export default function Providers({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
