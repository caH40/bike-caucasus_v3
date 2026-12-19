'use client';

import { useCallback, useSyncExternalStore } from 'react';
import type { Dispatch, SetStateAction } from 'react';

import { lcWebcamShadzhatmaz as lcName } from '@/constants/local-storage';

const listeners = new Set<() => void>();

/**
 * Читает сохранённый индекс вебкамеры и проверяет его допустимые границы.
 */
function getWebcamIndex(count: number): number {
  try {
    const value = Number(window.localStorage.getItem(lcName));

    return Number.isInteger(value) && value >= 0 && value < count ? value : 0;
  } catch {
    return 0;
  }
}

/**
 * Подписка на изменение индекса вебкамеры в текущей и других вкладках.
 */
function subscribe(listener: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === lcName) {
      listener();
    }
  };

  listeners.add(listener);
  window.addEventListener('storage', handleStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}

/**
 * Индекс выбранной вебкамеры с сохранением в localStorage.
 */
export function useWebcamIndex(count: number): [number, Dispatch<SetStateAction<number>>] {
  const webcamIndex = useSyncExternalStore(
    subscribe,
    () => getWebcamIndex(count),
    () => 0
  );

  const setWebcamIndex = useCallback<Dispatch<SetStateAction<number>>>(
    (value) => {
      const current = getWebcamIndex(count);
      const next = typeof value === 'function' ? value(current) : value;
      const normalized = Math.min(Math.max(Math.trunc(next), 0), count - 1);

      window.localStorage.setItem(lcName, String(normalized));
      listeners.forEach((listener) => listener());
    },
    [count]
  );

  return [webcamIndex, setWebcamIndex];
}
