'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

type Params<T extends FieldValues> = {
  key: string;
  form: UseFormReturn<T>;
};

/**
 * Сохраняет текущие значения формы в localStorage и восстанавливает их после открытия.
 * Черновик удаляется только явным вызовом clearDraft после успешного сохранения в БД.
 */
export function useFormDraft<T extends FieldValues>({
  key,
  form,
}: Params<T>): { clearDraft: () => void } {
  const { watch, reset } = form;
  const ignoreSaveRef = useRef(false);
  const releaseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);

      if (raw) {
        const parsed = JSON.parse(raw) as T;

        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          reset(parsed);
        }
      }
    } catch {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Хранилище может быть недоступно в приватном режиме браузера.
      }
    }

    const subscription = watch((values) => {
      if (ignoreSaveRef.current) {
        return;
      }

      try {
        window.localStorage.setItem(key, JSON.stringify(values));
      } catch {
        // Не прерываем ввод, если хранилище переполнено или недоступно.
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [key, reset, watch]);

  useEffect(
    () => () => {
      if (releaseTimerRef.current) {
        window.clearTimeout(releaseTimerRef.current);
      }
    },
    []
  );

  const clearDraft = useCallback(() => {
    ignoreSaveRef.current = true;

    try {
      window.localStorage.removeItem(key);
    } catch {
      // Игнорируем недоступность localStorage.
    }

    if (releaseTimerRef.current) {
      window.clearTimeout(releaseTimerRef.current);
    }

    releaseTimerRef.current = window.setTimeout(() => {
      ignoreSaveRef.current = false;
      releaseTimerRef.current = null;
    }, 150);
  }, [key]);

  return { clearDraft };
}
