import { useEffect, useState } from 'react';

import { getDistanceResults } from '@/actions/distance-result';

// types
import { TDistanceResultOptionNames } from '@/types/index.interface';
import { TDistanceResultDto } from '@/types/dto.types';
import { toast } from 'sonner';

type Params = {
  initialData: TDistanceResultDto[];
  distanceId: string;
  query: TDistanceResultOptionNames;
};

/**
 * Запрос результатов на дистанции с клиента при изменении фильтра query.
 */
export function useGetDistanceResults({ distanceId, query, initialData }: Params) {
  const [resultState, setResultState] = useState<{
    distanceId: string;
    query: TDistanceResultOptionNames;
    source: TDistanceResultDto[];
    results: TDistanceResultDto[] | null;
  } | null>(null);

  useEffect(() => {
    if (query === 'all') {
      return;
    }

    let cancelled = false;

    getDistanceResults(distanceId, query).then((r) => {
      if (cancelled) {
        return;
      }

      if (r.ok) {
        setResultState({
          distanceId,
          query,
          source: initialData,
          results: r.data || [],
        });
      } else {
        toast.error(r.message);
        setResultState({
          distanceId,
          query,
          source: initialData,
          results: null,
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [distanceId, query, initialData]);

  // Показываем последний результат для выбранного фильтра, даже если с сервера уже пришли новые данные.
  const isSameQuery =
    resultState !== null &&
    resultState.distanceId === distanceId &&
    resultState.query === query;

  // Запрос актуален, если он выполнен для этих же параметров и исходных данных с сервера.
  const isFreshResult = isSameQuery && resultState?.source === initialData;

  return {
    filteredResults:
      isSameQuery && resultState?.results ? resultState.results : initialData,
    isLoading: query !== 'all' && !isFreshResult,
  };
}
