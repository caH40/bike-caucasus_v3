'use client';

import { useMemo, useState } from 'react';

import { TUserDto } from '@/types/dto.types';
import { useDocsOnPage } from '@/hooks/useDocsOnPage';

import FilterBoxForTable from '../../../UI/FilterBoxForTable/FilterBoxForTable';
import styles from './ContainerTableUsers.module.css';
import TableUsersAdmin from '../../TableUsersAdmin/TableUsersAdmin';

type Props = { users: TUserDto[] | null };

/**
 * Блок для таблиц и их управления, что бы был один клиентский компонент.
 */
export default function ContainerTableUsers({ users }: Props) {
  const [search, setSearch] = useState('');
  const [docsOnPage, setDocsOnPage] = useDocsOnPage();

  const usersFiltered = useMemo(() => {
    if (!users) {
      return [];
    }

    return users.filter(
      (elm) =>
        elm.person.firstName?.toLowerCase().includes(search.toLowerCase()) ||
        elm.person.lastName?.toLowerCase().includes(search.toLowerCase()) ||
        !elm.person.firstName
    );
  }, [search, users]);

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
      <TableUsersAdmin users={usersFiltered} docsOnPage={docsOnPage} />
    </>
  );
}
