'use client';

import { useCallback, useSyncExternalStore } from 'react';
import type { Dispatch, SetStateAction } from 'react';

import { lcRecordsOnPage } from '@/constants/local-storage';
import { records } from '@/constants/other';

const DEFAULT_DOCS_ON_PAGE = 5;
const listeners = new Set<() => void>();

/**
 * Читает количество строк на странице из localStorage.
 * Некорректное или отсутствующее значение заменяется значением по умолчанию.
 */
function getDocsOnPage(): number {
  try {
    const value = Number(window.localStorage.getItem(lcRecordsOnPage));

    return records.some((record) => record.value === value) ? value : DEFAULT_DOCS_ON_PAGE;
  } catch {
    return DEFAULT_DOCS_ON_PAGE;
  }
}

/**
 * Значение для серверного рендера и гидрации.
 */
function getServerDocsOnPage(): number {
  return DEFAULT_DOCS_ON_PAGE;
}

/**
 * Подписка на изменение количества строк на странице в текущей и других вкладках.
 */
function subscribe(listener: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === lcRecordsOnPage) {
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
 * Хук для общего для всех таблиц количества строк на странице.
 */
export function useDocsOnPage(): [number, Dispatch<SetStateAction<number>>] {
  const docsOnPage = useSyncExternalStore(
    subscribe,
    getDocsOnPage,
    getServerDocsOnPage
  );

  const setDocsOnPage = useCallback<Dispatch<SetStateAction<number>>>((value) => {
    const nextValue = typeof value === 'function' ? value(getDocsOnPage()) : value;

    window.localStorage.setItem(lcRecordsOnPage, String(nextValue));
    listeners.forEach((listener) => listener());
  }, []);

  return [docsOnPage, setDocsOnPage];
}
