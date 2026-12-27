'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FormProvider,
  useFieldArray,
  useForm,
  useFormContext,
  useWatch,
} from 'react-hook-form';
import { toast } from 'sonner';

import { updateCampProgram } from '@/actions/camps';
import BlockUploadTrack from '@/components/UI/BlockUploadTrack/BlockUploadTrack';
import { useFileUpload } from '@/hooks/useFileUpload';
import type {
  TCampProgramDayForm,
  TCampTrackForm,
} from '@/types/camp-form';
import styles from './FormCampProgram.module.css';

type FormValues = {
  program: TCampProgramDayForm[];
};

type Props = {
  urlSlug: string;
  initialProgram: TCampProgramDayForm[];
};

const EMPTY_TRACK: TCampTrackForm = {
  originalTrackId: '',
  title: '',
  description: '',
  trackGPX: '',
  trackGPXTicket: '',
};

const EMPTY_DAY: TCampProgramDayForm = {
  originalDayNumber: null,
  date: '',
  title: '',
  description: '',
  distance: '',
  ascent: '',
  tracks: [],
};

type DayEditorProps = {
  dayIndex: number;
  totalDays: number;
  urlSlug: string;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
};

/**
 * Карточка одного дня программы с треками.
 */
function ProgramDayEditor({
  dayIndex,
  totalDays,
  urlSlug,
  onMoveUp,
  onMoveDown,
  onRemove,
}: DayEditorProps) {
  const {
    register,
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useFormContext<FormValues>();
  const tracks = useWatch({
    control,
    name: `program.${dayIndex}.tracks`,
  }) as TCampTrackForm[] | undefined;
  const { uploadFile, isUploadingFiles } = useFileUpload({
    uploadKind: 'gpx',
    entity: 'camp',
    mode: 'edit',
    scopeId: urlSlug,
  });
  const trackList = tracks ?? [];

  const addTrack = () => {
    const dayTracks = getValues().program[dayIndex]?.tracks ?? [];
    setValue(`program.${dayIndex}.tracks`, [...dayTracks, { ...EMPTY_TRACK }], {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const removeTrack = (trackIndex: number) => {
    const dayTracks = getValues().program[dayIndex]?.tracks ?? [];
    setValue(
      `program.${dayIndex}.tracks`,
      dayTracks.filter((_, index) => index !== trackIndex),
      { shouldDirty: true, shouldValidate: true }
    );
  };

  return (
    <li className={styles.day}>
      <input
        type="hidden"
        {...register(`program.${dayIndex}.originalDayNumber`, {
          setValueAs: (value) =>
            value === '' || value === null || value === undefined
              ? null
              : Number(value),
        })}
      />

      <div className={styles.dayHeader}>
        <h3 className={styles.dayTitle}>День {dayIndex + 1}</h3>
        <div className={styles.dayActions}>
          <button
            type="button"
            className={styles.smallButton}
            aria-label={`Переместить день ${dayIndex + 1} выше`}
            disabled={dayIndex === 0}
            onClick={onMoveUp}
          >
            ↑
          </button>
          <button
            type="button"
            className={styles.smallButton}
            aria-label={`Переместить день ${dayIndex + 1} ниже`}
            disabled={dayIndex === totalDays - 1}
            onClick={onMoveDown}
          >
            ↓
          </button>
          <button type="button" className={styles.deleteButton} onClick={onRemove}>
            Удалить
          </button>
        </div>
      </div>

      <div className={styles.fields}>
        <div className={styles.field}>
          <label htmlFor={`program-${dayIndex}-date`}>Дата</label>
          <input
            id={`program-${dayIndex}-date`}
            type="date"
            {...register(`program.${dayIndex}.date`, {
              required: 'Укажите дату дня.',
            })}
          />
          {errors.program?.[dayIndex]?.date?.message && (
            <span className={styles.error}>
              {errors.program[dayIndex]?.date?.message}
            </span>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor={`program-${dayIndex}-title`}>Название дня</label>
          <input
            id={`program-${dayIndex}-title`}
            type="text"
            {...register(`program.${dayIndex}.title`, {
              required: 'Укажите название дня.',
            })}
          />
          {errors.program?.[dayIndex]?.title?.message && (
            <span className={styles.error}>
              {errors.program[dayIndex]?.title?.message}
            </span>
          )}
        </div>

        <div className={`${styles.field} ${styles.fieldFull}`}>
          <label htmlFor={`program-${dayIndex}-description`}>Описание дня</label>
          <textarea
            id={`program-${dayIndex}-description`}
            rows={3}
            {...register(`program.${dayIndex}.description`)}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor={`program-${dayIndex}-distance`}>Дистанция, км</label>
          <input
            id={`program-${dayIndex}-distance`}
            type="number"
            min={0}
            step={0.1}
            {...register(`program.${dayIndex}.distance`)}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor={`program-${dayIndex}-ascent`}>Набор высоты, м</label>
          <input
            id={`program-${dayIndex}-ascent`}
            type="number"
            min={0}
            {...register(`program.${dayIndex}.ascent`)}
          />
        </div>
      </div>

      <div className={styles.tracks}>
        <div className={styles.tracksHeader}>
          <h4 className={styles.tracksTitle}>Треки дня</h4>
          <span className={styles.count}>Вариантов: {trackList.length}</span>
        </div>

        {trackList.length === 0 ? (
          <p className={styles.tracksEmpty}>
            Треков пока нет. Можно добавить один или несколько вариантов.
          </p>
        ) : (
          <div className={styles.trackList}>
            {trackList.map((track, trackIndex) => {
              const trackPath = `program.${dayIndex}.tracks.${trackIndex}` as const;

              return (
                <div key={`${track.originalTrackId}-${trackIndex}`} className={styles.track}>
                  <input type="hidden" {...register(`${trackPath}.originalTrackId`)} />
                  <input type="hidden" {...register(`${trackPath}.trackGPX`)} />
                  <input type="hidden" {...register(`${trackPath}.trackGPXTicket`)} />

                  <div className={styles.trackHeader}>
                    <h5 className={styles.trackTitle}>Трек {trackIndex + 1}</h5>
                    <button
                      type="button"
                      className={styles.deleteButton}
                      onClick={() => removeTrack(trackIndex)}
                    >
                      Удалить трек
                    </button>
                  </div>

                  <div className={styles.fields}>
                    <div className={styles.field}>
                      <label htmlFor={`${trackPath}-title`}>Название варианта</label>
                      <input
                        id={`${trackPath}-title`}
                        type="text"
                        placeholder="Например, Хард или Лайт"
                        {...register(`${trackPath}.title`, {
                          required: 'Укажите название трека.',
                        })}
                      />
                      {errors.program?.[dayIndex]?.tracks?.[trackIndex]?.title?.message && (
                        <span className={styles.error}>
                          {errors.program[dayIndex]?.tracks?.[trackIndex]?.title?.message}
                        </span>
                      )}
                    </div>

                    <div className={`${styles.field} ${styles.fieldFull}`}>
                      <label htmlFor={`${trackPath}-description`}>
                        Описание варианта
                      </label>
                      <textarea
                        id={`${trackPath}-description`}
                        rows={2}
                        {...register(`${trackPath}.description`)}
                      />
                    </div>
                  </div>

                  <BlockUploadTrack
                    title="GPX-трек"
                    ticket={track.trackGPXTicket || null}
                    setTicket={(ticket) =>
                      setValue(`${trackPath}.trackGPXTicket`, ticket ?? '', {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    uploadFile={uploadFile}
                    isLoading={isUploadingFiles}
                    value={
                      track.trackGPX || track.trackGPXTicket
                        ? 'Файл загружен'
                        : 'Файл не загружен'
                    }
                  />
                </div>
              );
            })}
          </div>
        )}

        <button type="button" className={styles.addTrackButton} onClick={addTrack}>
          Добавить трек
        </button>
      </div>
    </li>
  );
}

/**
 * Редактор программы сбора по дням.
 */
export default function FormCampProgram({ urlSlug, initialProgram }: Props) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const methods = useForm<FormValues>({
    defaultValues: { program: initialProgram },
    mode: 'all',
  });
  const {
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = methods;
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
    <FormProvider {...methods}>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <div className={styles.header}>
          <h2 className={styles.title}>Программа по дням</h2>
          <span className={styles.count}>Дней: {fields.length}</span>
        </div>

        <p className={styles.help}>
          Порядок карточек определяет номера дней. Города, ночёвки и правовые
          данные уже существующих дней сохраняются. В каждом дне можно добавить
          несколько треков и загрузить для них GPX-файлы.
        </p>

        {fields.length === 0 ? (
          <p className={styles.empty}>Программа пока не заполнена.</p>
        ) : (
          <ol className={styles.days}>
            {fields.map((field, index) => (
              <ProgramDayEditor
                key={field.id}
                dayIndex={index}
                totalDays={fields.length}
                urlSlug={urlSlug}
                onMoveUp={() => move(index, index - 1)}
                onMoveDown={() => move(index, index + 1)}
                onRemove={() => remove(index)}
              />
            ))}
          </ol>
        )}

        {errors.program?.root?.message && (
          <span className={styles.error}>{errors.program.root.message}</span>
        )}

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.addButton}
            onClick={() => append({ ...EMPTY_DAY, tracks: [] })}
          >
            Добавить день
          </button>
          <button type="submit" className={styles.submit} disabled={isBusy}>
            {isBusy ? 'Сохранение...' : 'Сохранить программу'}
          </button>
        </div>
      </form>
    </FormProvider>
  );
}
