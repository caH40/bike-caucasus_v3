'use client';

import { useMemo, useState } from 'react';

import { TRoleDto } from '@/types/dto.types';
import { useDocsOnPage } from '@/hooks/useDocsOnPage';
import FilterBoxForTable from '../../../UI/FilterBoxForTable/FilterBoxForTable';
import styles from './ContainerTableRoles.module.css';
import TableRoles from '../../TableRoles/TableRoles';

type Props = {
  roles: TRoleDto[];
};

/**
 * Блок для таблиц и их управления, что бы был один клиентский компонент.
 */
export default function ContainerTableRoles({ roles }: Props) {
  // Строка поиска разрешения.
  const [search, setSearch] = useState('');
  const [docsOnPage, setDocsOnPage] = useDocsOnPage();

  const rolesFiltered = useMemo(
    () =>
      roles.filter((elm) => {
        const nameFiltered = elm.name.toLowerCase().includes(search.toLowerCase());
        const descFiltered = elm.description?.toLowerCase().includes(search.toLowerCase());

        return nameFiltered || descFiltered;
      }),
    [search, roles]
  );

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
      <TableRoles roles={rolesFiltered} docsOnPage={docsOnPage} />
    </>
  );
}
