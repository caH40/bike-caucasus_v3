'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { deleteAllLogErrors } from '@/actions/logs';
import Button from '@/components/UI/Button/Button';
import { TGetErrorsDto } from '@/types/dto.types';
import { lcRecordsOnPage } from '@/constants/local-storage';
import type { TOptions } from '@/types/index.interface';

import FilterBoxForTable from '../../../UI/FilterBoxForTable/FilterBoxForTable';
import SelectCustom from '../../../UI/SelectCustom/SelectCustom';
import styles from './ContainerTableLogsError.module.css';
import TableLogsErrors from '../../TableLogsErrors/TableLogsErrors';

type Props = {
  logs: TGetErrorsDto[] | null;
};

const severityOptions: TOptions[] = [
  { id: 0, name: 'all', translation: 'Все' },
  { id: 1, name: 'critical', translation: 'Critical' },
  { id: 2, name: 'major', translation: 'Major' },
  { id: 3, name: 'minor', translation: 'Minor' },
];

/**
 * Блок для таблиц и их управления, что бы был один клиентский компонент.
 */
export default function ContainerTableLogsError({ logs }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('all');
  const [docsOnPage, setDocsOnPage] = useState(5);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const isMounting = useRef(true);

  useEffect(() => {
    const initialDocsOnPage = parseInt(localStorage.getItem(lcRecordsOnPage) || '5', 10);
    setDocsOnPage(initialDocsOnPage);
  }, []);

  useEffect(() => {
    // Если происходит монтирование компонента, то не записывать данные в Локальное хранилище.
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
    const logsBySeverity =
      severity === 'all' ? logs : logs.filter((elm) => elm.severity === severity);

    return logsBySeverity.filter((elm) =>
      [
        elm.message,
        elm.stack,
        elm.severity,
        elm.type,
        elm.stage,
        elm.provider,
        elm.code,
        elm.email,
        elm.username,
        elm.meta ? JSON.stringify(elm.meta) : '',
        elm.debugMeta ? JSON.stringify(elm.debugMeta) : '',
      ].some((value) => value?.toLowerCase().includes(query))
    );
  }, [search, severity, logs]);

  const handleDeleteAll = async () => {
    if (isDeletingAll) {
      return;
    }

    const isConfirmed = window.confirm(
      'Удалить все логи ошибок? Действие необратимо.'
    );

    if (!isConfirmed) {
      toast.warning('Удаление логов отменено.');
      return;
    }

    setIsDeletingAll(true);

    try {
      const response = await deleteAllLogErrors();

      if (!response.ok) {
        throw new Error(response.message);
      }

      toast.success(response.message);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось удалить логи ошибок.');
    } finally {
      setIsDeletingAll(false);
    }
  };

  return (
    <>
      <div className={styles.block__filter}>
        <Button
          name="Удалить все логи"
          getClick={handleDeleteAll}
          theme="green"
          loading={isDeletingAll}
          disabled={!logs?.length}
        />

        <div className={styles.severityFilter}>
          <SelectCustom
            state={severity}
            setState={setSeverity}
            options={severityOptions}
            defaultValue="all"
          />
        </div>

        <FilterBoxForTable
          docsOnPage={docsOnPage}
          setDocsOnPage={setDocsOnPage}
          search={search}
          setSearch={setSearch}
          placeholder={'поиск'}
        />
      </div>

      {/* Таблица */}
      <TableLogsErrors logs={logsFiltered} docsOnPage={docsOnPage} />
    </>
  );
}
