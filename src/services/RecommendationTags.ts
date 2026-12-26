import { ChampionshipModel } from '@/database/mongodb/Models/Championship';
import { News as NewsModel } from '@/database/mongodb/Models/News';
import {
  getChampionshipRecommendationTag,
  getNewsRecommendationDeadline,
  getNewsRecommendationTag,
} from '@/libs/utils/recommendations';
import { RECOMMENDATION_TAGS } from '@/constants/recommendations';
import type { TChampionshipStatus } from '@/types/models.interface';
import type { TRecommendationTag } from '@/types/recommendations';

type TNewsRow = {
  urlSlug: string;
  createdAt: Date;
  recommendUntil?: Date | null;
  recommendationTag?: TRecommendationTag;
};

type TChampionshipRow = {
  urlSlug: string;
  status: TChampionshipStatus;
  endDate: Date;
  recommendationTag?: TRecommendationTag;
};

type TTagCounts = Record<TRecommendationTag, number>;

export type TRecommendationUpdateSummary = {
  now: Date;
  news: TTagCounts & { updated: number };
  championships: TTagCounts & { updated: number };
};

function emptyCounts(): TTagCounts {
  return {
    [RECOMMENDATION_TAGS.active]: 0,
    [RECOMMENDATION_TAGS.evergreen]: 0,
    [RECOMMENDATION_TAGS.archive]: 0,
  };
}

/**
 * Обновляет сохранённые рекомендательные теги новостей и чемпионатов/этапов.
 * Идемпотентна: повторный запуск меняет только устаревшие значения.
 */
export async function updateRecommendationTags({
  now = new Date(),
  dryRun = false,
}: {
  now?: Date;
  dryRun?: boolean;
} = {}): Promise<TRecommendationUpdateSummary> {
  const news = await NewsModel.find(
    {},
    {
      urlSlug: true,
      createdAt: true,
      recommendUntil: true,
      recommendationTag: true,
      _id: false,
    }
  ).lean<TNewsRow[]>();

  const newsCounts = emptyCounts();
  const newsUpdates: Array<{
    urlSlug: string;
    recommendUntil?: Date;
    recommendationTag?: TRecommendationTag;
  }> = [];

  for (const item of news) {
    const deadline = getNewsRecommendationDeadline({
      createdAt: item.createdAt,
      recommendUntil: item.recommendUntil,
    });
    const recommendationTag = getNewsRecommendationTag({
      createdAt: item.createdAt,
      recommendUntil: item.recommendUntil,
      now,
    });
    newsCounts[recommendationTag] += 1;

    const update: (typeof newsUpdates)[number] = { urlSlug: item.urlSlug };

    if (!item.recommendUntil && deadline) {
      update.recommendUntil = deadline;
    }
    if (item.recommendationTag !== recommendationTag) {
      update.recommendationTag = recommendationTag;
    }
    if (Object.keys(update).length > 1) {
      newsUpdates.push(update);
    }
  }

  const championships = await ChampionshipModel.find(
    {},
    {
      urlSlug: true,
      status: true,
      endDate: true,
      recommendationTag: true,
      _id: false,
    }
  ).lean<TChampionshipRow[]>();

  const championshipCounts = emptyCounts();
  const championshipUpdates: Array<{
    urlSlug: string;
    recommendationTag: TRecommendationTag;
  }> = [];

  for (const item of championships) {
    const recommendationTag = getChampionshipRecommendationTag({
      status: item.status,
      endDate: item.endDate,
      now,
    });
    championshipCounts[recommendationTag] += 1;

    if (item.recommendationTag !== recommendationTag) {
      championshipUpdates.push({
        urlSlug: item.urlSlug,
        recommendationTag,
      });
    }
  }

  if (!dryRun) {
    if (newsUpdates.length > 0) {
      await NewsModel.bulkWrite(
        newsUpdates.map(({ urlSlug, ...update }) => ({
          updateOne: {
            filter: { urlSlug },
            update: { $set: update },
          },
        }))
      );
    }
    if (championshipUpdates.length > 0) {
      await ChampionshipModel.bulkWrite(
        championshipUpdates.map(({ urlSlug, recommendationTag }) => ({
          updateOne: {
            filter: { urlSlug },
            update: { $set: { recommendationTag } },
          },
        }))
      );
    }
  }

  return {
    now,
    news: { ...newsCounts, updated: newsUpdates.length },
    championships: {
      ...championshipCounts,
      updated: championshipUpdates.length,
    },
  };
}
