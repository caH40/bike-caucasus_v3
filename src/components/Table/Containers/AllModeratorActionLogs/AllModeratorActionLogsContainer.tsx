'use client';

import { useState } from 'react';

import { useDocsOnPage } from '@/hooks/useDocsOnPage';
import FilterBoxForTable from '../../../UI/FilterBoxForTable/FilterBoxForTable';
import TableAllModeratorActionLogs from '../../TableAllModeratorActionLogs/TableAllModeratorActionLogs';
import styles from './AllModeratorActionLogsContainer.module.css';

// types
import { TGetModeratorActionLogDto } from '@/types/dto.types';

type Props = {
  logs: TGetModeratorActionLogDto[];
};

/**
 * Блок для таблиц и их управления, что бы был один клиентский компонент.
 */
export default function AllModeratorActionLogsContainer({ logs }: Props) {
  const [search, setSearch] = useState('');
  const [docsOnPage, setDocsOnPage] = useDocsOnPage();

  // Поиск по логам модерации пока не реализован: search не участвует в выборке.
  const logsFiltered = logs;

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
      <TableAllModeratorActionLogs logs={logsFiltered} docsOnPage={docsOnPage} />
    </>
  );
}
