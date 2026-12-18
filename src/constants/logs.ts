import type { TLogsErrorSeverity } from '@/types/models.interface';

/**
 * Подписи важности ошибок для интерфейса.
 */
export const errorSeverityLabels: Record<TLogsErrorSeverity, string> = {
  critical: 'Critical',
  major: 'Major',
  minor: 'Minor',
};
