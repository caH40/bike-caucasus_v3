'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFieldArray, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { updateCampProgram } from '@/actions/camps';
import type { TCampProgramDayForm } from '@/types/camp-form';
import styles from './FormCampProgram.module.css';

type FormValues = {
  program: TCampProgramDayForm[];
};

type Props = {
  urlSlug: string;
  initialProgram: TCampProgramDayForm[];
};

const EMPTY_DAY: TCampProgramDayForm = {
  originalDayNumber: null,
  date: '',
  title: '',
  description: '',
  distance: '',
  ascent: '',
};

/**
 * Редактор программы сбора по дням.
 */
export default function FormCampProgram({ urlSlug, initialProgram }: Props) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: { program: initialProgram },
    mode: 'all',
  });
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'program',
  });

  const onSubmit = handleSubmit(async ({ program }) => {
    setIsBusy(true);

    try {
      const response = await updateCampProgram({ urlSlug, program });

      if (!response.ok || !response.data) {
        toast.error(response.message);
        return;
      }

      reset({ program: response.data });
      toast.success(response.message);
      router.refresh();
    } finally {
      setIsBusy(false);
    }
  });

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <div className={styles.header}>
        <h2 className={styles.title}>Программа по дням</h2>
        <span className={styles.count}>Дней: {fields.length}</span>
      </div>

      <p className={styles.help}>
        Порядок карточек определяет номера дней. Треки, города, ночёвки и
        правовые данные уже существующих дней сохраняются. Даты дней должны
        находиться в пределах дат сбора.
      </p>

      {fields.length === 0 ? (
        <p className={styles.empty}>Программа пока не заполнена.</p>
      ) : (
        <ol className={styles.days}>
          {fields.map((field, index) => (
            <li key={field.id} className={styles.day}>
              <input
                type="hidden"
                {...register(`program.${index}.originalDayNumber`, {
                  setValueAs: (value) =>
                    value === '' || value === null || value === undefined
                      ? null
                      : Number(value),
                })}
              />

              <div className={styles.dayHeader}>
                <h3 className={styles.dayTitle}>День {index + 1}</h3>
                <div className={styles.dayActions}>
                  <button
                    type="button"
                    className={styles.smallButton}
                    aria-label={`Переместить день ${index + 1} выше`}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className={styles.smallButton}
                    aria-label={`Переместить день ${index + 1} ниже`}
                    disabled={index === fields.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className={styles.deleteButton}
                    onClick={() => remove(index)}
                  >
                    Удалить
                  </button>
                </div>
              </div>

              <div className={styles.fields}>
                <div className={styles.field}>
                  <label htmlFor={`program-${index}-date`}>Дата</label>
                  <input
                    id={`program-${index}-date`}
                    type="date"
                    {...register(`program.${index}.date`, {
                      required: 'Укажите дату дня.',
                    })}
                  />
                  {errors.program?.[index]?.date?.message && (
                    <span className={styles.error}>
                      {errors.program[index]?.date?.message}
                    </span>
                  )}
                </div>

                <div className={styles.field}>
                  <label htmlFor={`program-${index}-title`}>Название дня</label>
                  <input
                    id={`program-${index}-title`}
                    type="text"
                    {...register(`program.${index}.title`, {
                      required: 'Укажите название дня.',
                    })}
                  />
                  {errors.program?.[index]?.title?.message && (
                    <span className={styles.error}>
                      {errors.program[index]?.title?.message}
                    </span>
                  )}
                </div>

                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label htmlFor={`program-${index}-description`}>
                    Описание дня
                  </label>
                  <textarea
                    id={`program-${index}-description`}
                    rows={3}
                    {...register(`program.${index}.description`)}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor={`program-${index}-distance`}>
                    Дистанция, км
                  </label>
                  <input
                    id={`program-${index}-distance`}
                    type="number"
                    min={0}
                    step={0.1}
                    {...register(`program.${index}.distance`)}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor={`program-${index}-ascent`}>
                    Набор высоты, м
                  </label>
                  <input
                    id={`program-${index}-ascent`}
                    type="number"
                    min={0}
                    {...register(`program.${index}.ascent`)}
                  />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.addButton}
          onClick={() => append({ ...EMPTY_DAY })}
        >
          Добавить день
        </button>
        <button type="submit" className={styles.submit} disabled={isBusy}>
          {isBusy ? 'Сохранение...' : 'Сохранить программу'}
        </button>
      </div>
    </form>
  );
}
