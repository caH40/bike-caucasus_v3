import type { TRecommendationTag } from '@/types/recommendations';

/**
 * Теги рекомендательного виджета РСЯ.
 */
export const RECOMMENDATION_TAGS = {
  active: 'bc-rec-active',
  evergreen: 'bc-rec-evergreen',
  archive: 'bc-rec-archive',
} as const satisfies Record<string, TRecommendationTag>;

export const RECOMMENDATION_TAG_VALUES: TRecommendationTag[] = Object.values(
  RECOMMENDATION_TAGS
);

export const NEWS_RECOMMENDATION_DEFAULT_DAYS = 10;
export const CHAMPIONSHIP_RECOMMENDATION_GRACE_DAYS = 2;
export const RECOMMENDATION_TIME_ZONE = 'Europe/Moscow';
