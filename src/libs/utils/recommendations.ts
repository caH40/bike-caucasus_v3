import { DateTime } from 'luxon';

import {
  CHAMPIONSHIP_RECOMMENDATION_GRACE_DAYS,
  NEWS_RECOMMENDATION_DEFAULT_DAYS,
  RECOMMENDATION_TAGS,
  RECOMMENDATION_TIME_ZONE,
} from '@/constants/recommendations';
import { millisecondsInDay } from '@/constants/date';
import type { TChampionshipStatus } from '@/types/models.interface';
import type { TRecommendationTag } from '@/types/recommendations';

function toValidDate(value?: Date | string | null): Date | null {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Дата окончания показа новости в рекомендациях.
 * Явно заданная дата важнее значения по умолчанию (10 дней с публикации).
 */
export function getNewsRecommendationDeadline({
  createdAt,
  recommendUntil,
}: {
  createdAt?: Date | string | null;
  recommendUntil?: Date | string | null;
}): Date | null {
  const manualUntil = toValidDate(recommendUntil);
  if (manualUntil) {
    return manualUntil;
  }

  const publishedAt = toValidDate(createdAt);
  if (!publishedAt) {
    return null;
  }

  return new Date(
    publishedAt.getTime() + NEWS_RECOMMENDATION_DEFAULT_DAYS * millisecondsInDay
  );
}

/**
 * Определяет рекомендательный тег новости.
 */
export function getNewsRecommendationTag({
  createdAt,
  recommendUntil,
  now = new Date(),
}: {
  createdAt?: Date | string | null;
  recommendUntil?: Date | string | null;
  now?: Date;
}): TRecommendationTag {
  const deadline = getNewsRecommendationDeadline({ createdAt, recommendUntil });

  return deadline && now.getTime() <= deadline.getTime()
    ? RECOMMENDATION_TAGS.active
    : RECOMMENDATION_TAGS.archive;
}

/**
 * Дата окончания показа чемпионата или этапа в рекомендациях:
 * конец дня окончания по Москве + два дня.
 */
function getChampionshipRecommendationDeadline(endDate: Date): Date {
  return DateTime.fromJSDate(endDate, { zone: 'utc' })
    .setZone(RECOMMENDATION_TIME_ZONE)
    .endOf('day')
    .plus({ days: CHAMPIONSHIP_RECOMMENDATION_GRACE_DAYS })
    .toJSDate();
}

/**
 * Определяет рекомендательный тег чемпионата или этапа.
 */
export function getChampionshipRecommendationTag({
  status,
  endDate,
  now = new Date(),
}: {
  status: TChampionshipStatus;
  endDate?: Date | string | null;
  now?: Date;
}): TRecommendationTag {
  if (status === 'cancelled') {
    return RECOMMENDATION_TAGS.archive;
  }

  const end = toValidDate(endDate);
  if (!end) {
    return RECOMMENDATION_TAGS.archive;
  }

  return now.getTime() <= getChampionshipRecommendationDeadline(end).getTime()
    ? RECOMMENDATION_TAGS.active
    : RECOMMENDATION_TAGS.archive;
}
