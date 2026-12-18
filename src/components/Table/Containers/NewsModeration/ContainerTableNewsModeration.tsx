'use client';

import { useMemo, useState } from 'react';

import { useDocsOnPage } from '@/hooks/useDocsOnPage';
import FilterBoxForTable from '../../../UI/FilterBoxForTable/FilterBoxForTable';
import { TNewsGetOneDto } from '@/types/dto.types';
import TableNewsList from '../../TableNewsList/TableNewsList';
import styles from './ContainerTableNewsModeration.module.css';

type Props = {
  news: TNewsGetOneDto[] | null;
  idUserDB: string | undefined;
};

/**
 * Блок для таблиц и их управления, что бы был один клиентский компонент.
 */
export default function ContainerTableNewsModeration({ news, idUserDB }: Props) {
  const [search, setSearch] = useState('');
  const [docsOnPage, setDocsOnPage] = useDocsOnPage();

  const newsFiltered = useMemo(() => {
    if (!news) {
      return [];
    }

    return news.filter(
      (elm) =>
        elm.author.person.lastName?.toLowerCase().includes(search.toLowerCase()) ||
        elm.title.toLowerCase().includes(search.toLowerCase())
    );
  }, [search, news]);

  return (
    <>
      <div className={styles.block__filter}>
        <FilterBoxForTable
          docsOnPage={docsOnPage}
          setDocsOnPage={setDocsOnPage}
          search={search}
          setSearch={setSearch}
          placeholder={'поиск'}
        />
      </div>

      {/* Таблица */}
      <TableNewsList news={newsFiltered} docsOnPage={docsOnPage} idUserDB={idUserDB} />
    </>
  );
}
