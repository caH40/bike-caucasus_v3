import { lcSuffixCampModeration } from '@/constants/local-storage';

/**
 * Удаляет localStorage-черновики всех форм редактирования сбора.
 *
 * Черновики привязаны к urlSlug. После удаления сбора urlSlug может быть
 * повторно выдан новому сбору с тем же названием, поэтому старые черновики
 * нужно очистить до открытия формы редактирования.
 */
export function clearCampEditDrafts(urlSlug: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  const prefix = `${lcSuffixCampModeration}edit-${urlSlug}-`;

  try {
    const keys: string[] = [];

    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);

      if (key?.startsWith(prefix)) {
        keys.push(key);
      }
    }

    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // localStorage может быть недоступен в приватном режиме браузера.
  }
}
