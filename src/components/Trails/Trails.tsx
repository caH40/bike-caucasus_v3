'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import cn from 'classnames/bind';

import { lcSuffixTrailsFilters as suffix } from '@/constants/local-storage';
import { useActiveFiltersTrails } from '@/hooks/useActiveFiltersTrails';
import { useLSTrails } from '@/hooks/local_storage/useLSTrails';
import { useLSTrailsInit } from '@/hooks/local_storage/useLSTrailsInit';
import BlockFilterTrails from '../BlockFilterTrails/BlockFilterTrails';
import TrailCard from '../TrailCard/TrailCard';
import AdContainer from '../AdContainer/AdContainer';
import type { ServerResponse } from '@/types/index.interface';
import type { TTrailDto } from '@/types/dto.types';
import styles from './Trails.module.css';

const cx = cn.bind(styles);

type Props = {
  getTrails: ({
     
    bikeType,
     
    region,
     
    difficultyLevel,
     
    search,
  }: {
    bikeType: string;
    region: string;
    difficultyLevel: string;
    search: string;
  }) => Promise<ServerResponse<TTrailDto[] | null> | undefined>;
};

/**
 * Блок отображения карточек маршрутов и фильтров к ним.
 */
export default function Trails({ getTrails }: Props) {
  const lastQueryRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);
  const [trails, setTrails] = useState<TTrailDto[] | null | undefined>(null);
  const [bikeType, setBikeType] = useState<string>(''); // Маршрут для какого типа велосипедов.
  const [region, setRegion] = useState<string>('');
  const [difficultyLevel, setDifficultyLevel] = useState<string>('');
  const [sortDirection, setSortDirection] = useState<string>('');
  const [sortTarget, setSortTarget] = useState<string>('');
  const [search, setSearch] = useState<string>('');

  const hasFilters = useActiveFiltersTrails({
    bikeType,
    region,
    difficultyLevel,
    search,
  });

  useLSTrailsInit({
    setBikeType,
    setRegion,
    setDifficultyLevel,
    setSortDirection,
    setSortTarget,
  });
  useLSTrails({ bikeType, region, difficultyLevel, sortDirection, sortTarget });

  // Сортировка маршрутов.
  const sortedTrails = useMemo(() => {
    if (!trails) {
      return [];
    }

    return [...trails].sort((a, b) => {
      const target = sortTarget as keyof TTrailDto;

      const aValue = a[target];
      const bValue = b[target];

      if (aValue === undefined || bValue === undefined) {
        return 0; // или другое значение по умолчанию, если одно из значений undefined
      }

      if (sortDirection === 'down') {
        if (typeof aValue === 'number' && typeof bValue === 'number') {
          return bValue - aValue;
        } else if (typeof aValue === 'string' && typeof bValue === 'string') {
          return bValue.localeCompare(aValue);
        }
      } else if (sortDirection === 'up') {
        if (typeof aValue === 'number' && typeof bValue === 'number') {
          return aValue - bValue;
        } else if (typeof aValue === 'string' && typeof bValue === 'string') {
          return aValue.localeCompare(bValue);
        }
      }
      return 0;
    });
  }, [trails, sortTarget, sortDirection]);

  useEffect(() => {
    // При первом запросе берём сохранённые фильтры из localStorage, пока хук
    // useLSTrailsInit ещё не передал их в состояние компонента.
    const filters =
      lastQueryRef.current === null
        ? {
            bikeType: localStorage.getItem(`${suffix}bikeType`) ?? '',
            region: localStorage.getItem(`${suffix}region`) ?? '',
            difficultyLevel: localStorage.getItem(`${suffix}difficultyLevel`) ?? '',
            search: '',
          }
        : { bikeType, region, difficultyLevel, search };

    const query = {
      bikeType: filters.bikeType === 'нет фильтров' ? '' : filters.bikeType,
      region: filters.region === 'нет фильтров' ? '' : filters.region,
      difficultyLevel:
        filters.difficultyLevel === 'нет фильтров' ? '' : filters.difficultyLevel,
      search: filters.search,
    };

    const queryKey = JSON.stringify(query);
    if (lastQueryRef.current === queryKey) {
      return;
    }

    lastQueryRef.current = queryKey;
    const requestId = ++requestIdRef.current;

    getTrails(query).then((res) => {
      if (requestId !== requestIdRef.current) {
        return;
      }

      setTrails(res?.data);
    });
  }, [getTrails, bikeType, region, difficultyLevel, search]);

  const resetFilters = () => {
    setBikeType('нет фильтров');
    setRegion('нет фильтров');
    setDifficultyLevel('нет фильтров');
    setSearch('');
  };

  return (
    <>
      <BlockFilterTrails
        bikeType={bikeType}
        setBikeType={setBikeType}
        region={region}
        setRegion={setRegion}
        difficultyLevel={difficultyLevel}
        setDifficultyLevel={setDifficultyLevel}
        hasFilters={hasFilters}
        resetFilters={resetFilters}
        quantityTrails={sortedTrails?.length}
        sortDirection={sortDirection}
        setSortDirection={setSortDirection}
        sortTarget={sortTarget}
        setSortTarget={setSortTarget}
        search={search}
        setSearch={setSearch}
      />

      <div className={styles.wrapper}>
        {sortedTrails &&
          sortedTrails.map((trail, index) => {
            // Отображение рекламного блока в мобильной версии после третьей карточки.
            if (index === 3) {
              return [
                <div className={cx('block__ad-mobile')} key="ad-1">
                  <AdContainer adsNumber={14} />
                </div>,
                <TrailCard trail={trail} key={trail._id} />,
              ];
            }

            return <TrailCard trail={trail} key={trail._id} />;
          })}
      </div>
    </>
  );
}
