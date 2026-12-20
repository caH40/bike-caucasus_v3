'use client';

import NextLink, { useLinkStatus } from 'next/link';
import { type ComponentProps } from 'react';
import { createPortal } from 'react-dom';

import RouteLoading from './RouteLoading';

/**
 * Показывает общий спиннер, пока переход по ссылке ожидает загрузки.
 */
function LinkPendingIndicator() {
  const { pending } = useLinkStatus();

  if (!pending || typeof document === 'undefined') {
    return null;
  }

  return createPortal(<RouteLoading />, document.body);
}

/**
 * Ссылка Next.js с индикатором незавершённого перехода.
 */
export default function NavigationLink({
  children,
  ...props
}: ComponentProps<typeof NextLink>) {
  return (
    <NextLink {...props}>
      <>
        {children}
        <LinkPendingIndicator />
      </>
    </NextLink>
  );
}
