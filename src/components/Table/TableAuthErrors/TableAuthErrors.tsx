'use client';

import { useEffect, useMemo } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable,
} from '@tanstack/react-table';

import { getTimerLocal } from '@/libs/utils/date-local';
import Pagination from '@/components/UI/Pagination/Pagination';
import type { TGetAuthErrorsDto } from '@/types/dto.types';
import styles from '../TableCommon.module.css';

type Props = {
  logs: TGetAuthErrorsDto[];
  docsOnPage: number;
};

const columns = [
  {
    header: '#',
    accessorKey: 'id',
    cell: (props: any) => <span>{props.getValue()}</span>,
  },
  {
    header: 'Дата',
    accessorKey: 'createdAt',
    cell: (props: any) => <span>{getTimerLocal(props.getValue(), 'DDMMYYHm')}</span>,
  },
  {
    header: 'Тип / этап',
    accessorKey: 'type',
    cell: (props: any) => (
      <span>
        {props.row.original.type}
        {props.row.original.stage ? ` / ${props.row.original.stage}` : ''}
      </span>
    ),
  },
  {
    header: 'Провайдер',
    accessorKey: 'provider',
    cell: (props: any) => <span>{props.getValue() || '—'}</span>,
  },
  {
    header: 'Код / статус',
    accessorKey: 'code',
    cell: (props: any) => (
      <span>
        {props.getValue() || '—'}
        {props.row.original.statusCode ? ` (${props.row.original.statusCode})` : ''}
      </span>
    ),
  },
  {
    header: 'Кто (email / логин)',
    accessorKey: 'email',
    cell: (props: any) => <span>{props.getValue() || props.row.original.username || '—'}</span>,
  },
  {
    header: 'Описание ошибки',
    accessorKey: 'message',
    cell: (props: any) => <span>{props.getValue()}</span>,
  },
];

/**
 * Таблица логов ошибок аутентификации.
 */
export default function TableAuthErrors({ logs, docsOnPage = 5 }: Props) {
  const data = useMemo(() => [...logs], [logs]);

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageIndex: 0,
        pageSize: 10,
      },
    },
  });

  useEffect(() => {
    table.setPageSize(docsOnPage);
    table.setPageIndex(0);
  }, [docsOnPage, table]);

  return (
    <div className={styles.wrapper}>
      <div className={styles.wrapper__wide}>
        <table className={styles.table}>
          <caption className={styles.caption}>Таблица логов ошибок аутентификации</caption>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr className={styles.trh} key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th className={styles.th} key={header.id}>
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr className={styles.tr} key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td className={styles.td} key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination
        isFirstPage={!table.getCanPreviousPage()}
        isLastPage={!table.getCanNextPage()}
        quantityPages={table.getPageCount()}
        page={table.getState().pagination.pageIndex}
        setPage={table.setPageIndex}
      />
    </div>
  );
}
