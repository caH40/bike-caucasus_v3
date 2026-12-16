'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import type { TGetAuthErrorsDto } from '@/types/dto.types';
import { lcRecordsOnPage } from '@/constants/local-storage';

import FilterBoxForTable from '../../../UI/FilterBoxForTable/FilterBoxForTable';
import styles from './ContainerTableAuthErrors.module.css';
import TableAuthErrors from '../../TableAuthErrors/TableAuthErrors';

type Props = {
  logs: TGetAuthErrorsDto[] | null;
};

/**
 * Контейнер таблицы логов ошибок аутентификации с фильтром и пагинацией.
 */
export default function ContainerTableAuthErrors({ logs }: Props) {
  const [search, setSearch] = useState('');
  const [docsOnPage, setDocsOnPage] = useState(5);
  const isMounting = useRef(true);

  useEffect(() => {
    const initialDocsOnPage = parseInt(localStorage.getItem(lcRecordsOnPage) || '5', 10);
    setDocsOnPage(initialDocsOnPage);
  }, []);

  useEffect(() => {
    if (isMounting.current) {
      isMounting.current = false;
      return;
    }

    localStorage.setItem(lcRecordsOnPage, String(docsOnPage));
  }, [docsOnPage]);

  const logsFiltered = useMemo(() => {
    if (!logs) {
      return [];
    }

    const query = search.toLowerCase();

    return logs.filter((elm) =>
      [
        elm.message,
        elm.code,
        elm.type,
        elm.stage,
        elm.provider,
        elm.email,
        elm.username,
        elm.stack,
        elm.meta ? JSON.stringify(elm.meta) : '',
      ].some((value) => value?.toLowerCase().includes(query))
    );
  }, [search, logs]);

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

      <TableAuthErrors logs={logsFiltered} docsOnPage={docsOnPage} />
    </>
  );
}
