'use client';

import { useState, type Dispatch, type SetStateAction } from 'react';
import { toast } from 'sonner';

import TableModerationRacePointsTable from '../../TableModerationRacePointsTable/TableModerationRacePointsTable';
import FormRacePointsTable from '@/components/UI/Forms/FormRacePointsTable/FormRacePointsTable';
import AddRemoveSquareButtonGroup from '@/components/AddRemoveSquareButtonGroup/AddRemoveSquareButtonGroup';
import AddRemoveSquareButton from '@/components/UI/Buttons/AddRemoveSquareButton';
import TableRacePointsTable from '../../TableRacePointsTable/TableRacePointsTable';
import Spacer from '@/components/Spacer/Spacer';
import styles from './ContainerModerationRacePointsTables.module.css';

// types
import { TRacePointsTableDto } from '@/types/dto.types';
import { RacePointsTableState, TRacePointsTableAction } from '@/types/index.interface';

type Props = {
  racePointsTables: TRacePointsTableDto[];
  organizerId: string;
};

/**
 * Блок для модерации очковых таблиц, что бы был один клиентский компонент.
 */
export default function ContainerModerationRacePointsTables({
  racePointsTables,
  organizerId,
}: Props) {
  const [selection, setSelection] = useState<{
    table: RacePointsTableState;
    source: TRacePointsTableDto[];
  } | null>(null);
   
  const [, setIsFormDirty] = useState(false);

  // Выбор актуален только для того же списка таблиц, который был при его открытии.
  const racePointsTable = selection?.source === racePointsTables ? selection.table : null;

  const setRacePointsTable: Dispatch<SetStateAction<RacePointsTableState | null>> = (value) => {
    setSelection((current) => {
      const currentTable = current?.source === racePointsTables ? current.table : null;
      const nextTable = typeof value === 'function' ? value(currentTable) : value;

      return nextTable ? { table: nextTable, source: racePointsTables } : null;
    });
  };

  // Редактирование выбранной очковой таблицы.
  const handleClick = (_id: string | null, action: TRacePointsTableAction) => {
    if (_id === null && action === 'create') {
      setRacePointsTable({ action });
      return;
    }

    if (!_id || _id === 'undefined') {
      toast.error(`Не получен _id ${_id}!`);
      return;
    }

    const data = racePointsTables.find((r) => r._id === _id);

    if (!data) {
      toast.error(`Не получены данные очковой таблицы с _id ${_id}!`);
      return;
    }

    setRacePointsTable({ data, action });
  };

  return (
    <>
      {/* Таблица */}
      <Spacer margin="b-md">
        <TableModerationRacePointsTable
          racePointsTables={racePointsTables}
          docsOnPage={50}
          handleClick={handleClick}
        />
      </Spacer>

      <Spacer margin="b-lg">
        <AddRemoveSquareButtonGroup label={'Добавить таблицу'}>
          <AddRemoveSquareButton
            action={'add'}
            actionFunction={() => handleClick(null, 'create')}
          />
        </AddRemoveSquareButtonGroup>
      </Spacer>

      {racePointsTable?.data && racePointsTable.action === 'view' && (
        <div className={styles.points}>
          <TableRacePointsTable racePointsTable={racePointsTable.data} />
        </div>
      )}

      {racePointsTable &&
        (racePointsTable.action === 'edit' || racePointsTable.action === 'create') && (
          <div className={styles.form}>
            <FormRacePointsTable
              racePointsTable={racePointsTable.data}
              organizerId={organizerId}
              setIsFormDirty={setIsFormDirty}
              action={racePointsTable.action}
              setRacePointsTable={setRacePointsTable}
            />
          </div>
        )}
    </>
  );
}
