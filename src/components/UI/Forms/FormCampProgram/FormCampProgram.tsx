'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Controller,
  FormProvider,
  useFieldArray,
  useForm,
  useFormContext,
  useWatch,
} from 'react-hook-form';
import { toast } from 'sonner';

import { updateCampProgram } from '@/actions/camps';
import BlockUploadTrack from '@/components/UI/BlockUploadTrack/BlockUploadTrack';
import BoxInput from '@/components/UI/BoxInput/BoxInput';
import BoxSelectNew from '@/components/UI/BoxSelect/BoxSelectNew';
import BoxTextarea from '@/components/UI/BoxTextarea/BoxTextarea';
import CheckboxRounded from '@/components/UI/CheckboxRounded/CheckboxRounded';
import {
  CAMP_OVERNIGHT_OPTION_LABELS,
  CAMP_OVERNIGHT_OPTION_TYPES,
} from '@/constants/camps';
import { lcSuffixCampModeration } from '@/constants/local-storage';
import { useFileUpload } from '@/hooks/useFileUpload';
import { useFormDraft } from '@/hooks/useFormDraft';
import type {
  TCampCityInfoForm,
  TCampOvernightForm,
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

const EMPTY_CITY: TCampCityInfoForm = {
  name: '',
  description: '',
  photos: '',
  attractions: [],
};

const EMPTY_ATTRACTION = {
  title: '',
  description: '',
  imageUrl: '',
  url: '',
};

const EMPTY_OVERNIGHT_OPTION = {
  originalId: '',
  type: CAMP_OVERNIGHT_OPTION_TYPES[0],
  title: '',
  description: '',
  address: '',
  website: '',
  phone: '',
  bookingUrl: '',
  price: '',
  photos: '',
  amenities: '',
  isRecommended: false,
};

const CAMP_OVERNIGHT_TYPE_OPTIONS = CAMP_OVERNIGHT_OPTION_TYPES.map(
  (value, index) => ({
    id: index + 1,
    name: value,
    translation: CAMP_OVERNIGHT_OPTION_LABELS[value],
  })
);

const EMPTY_DAY: TCampProgramDayForm = {
  originalDayNumber: null,
  date: '',
  title: '',
  description: '',
  distance: '',
  ascent: '',
  tracks: [],
  cityInfo: [],
  overnight: null,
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
 * Редактор городов и достопримечательностей одного дня.
 */
function CityInfoEditor({ dayIndex }: { dayIndex: number }) {
  const {
    register,
    control,
    trigger,
    setValue,
    formState: { errors },
  } = useFormContext<FormValues>();
  const cities =
    (useWatch({
      control,
      name: `program.${dayIndex}.cityInfo`,
    }) as TCampCityInfoForm[] | undefined) ?? [];

  const setCities = (next: TCampCityInfoForm[]) => {
    setValue(`program.${dayIndex}.cityInfo`, next, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const addCity = () => {
    setCities([...cities, { ...EMPTY_CITY, attractions: [] }]);
    window.setTimeout(() => {
      void trigger();
    }, 0);
  };
  const removeCity = (cityIndex: number) =>
    setCities(cities.filter((_, index) => index !== cityIndex));

  const addAttraction = (cityIndex: number) => {
    setCities(
      cities.map((city, index) =>
        index === cityIndex
          ? { ...city, attractions: [...city.attractions, { ...EMPTY_ATTRACTION }] }
          : city
      )
    );
    window.setTimeout(() => {
      void trigger();
    }, 0);
  };

  const removeAttraction = (cityIndex: number, attractionIndex: number) => {
    setCities(
      cities.map((city, index) =>
        index === cityIndex
          ? {
              ...city,
              attractions: city.attractions.filter(
                (_, currentIndex) => currentIndex !== attractionIndex
              ),
            }
          : city
      )
    );
  };

  return (
    <details className={styles.subsection}>
      <summary className={styles.subsectionSummary}>
        Город и достопримечательности · {cities.length}
      </summary>

      {cities.length === 0 ? (
        <p className={styles.subEmpty}>Города и достопримечательности не добавлены.</p>
      ) : (
        <div className={styles.cityList}>
          {cities.map((city, cityIndex) => {
            const cityPath = `program.${dayIndex}.cityInfo.${cityIndex}` as const;

            return (
              <div key={cityIndex} className={styles.cityCard}>
                <div className={styles.subHeader}>
                  <h5 className={styles.subTitle}>Город {cityIndex + 1}</h5>
                  <button
                    type="button"
                    className={styles.deleteButton}
                    onClick={() => removeCity(cityIndex)}
                  >
                    Удалить город
                  </button>
                </div>

                <div className={styles.fields}>
                  <BoxInput
                    id={`city-${dayIndex}-${cityIndex}-name`}
                    label="Название города"
                    type="text"
                    autoComplete="off"
                    register={register(`${cityPath}.name`, {
                      required: 'Укажите название города.',
                    })}
                    validationText={
                      errors.program?.[dayIndex]?.cityInfo?.[cityIndex]?.name?.message ??
                      ''
                    }
                  />

                  <div className={styles.fieldFull}>
                    <BoxTextarea
                      id={`city-${dayIndex}-${cityIndex}-description`}
                      label="Описание города"
                      type="text"
                      autoComplete="off"
                      minRows={2}
                      register={register(`${cityPath}.description`)}
                    />
                  </div>

                  <div className={styles.fieldFull}>
                    <BoxTextarea
                      id={`city-${dayIndex}-${cityIndex}-photos`}
                      label="Фотографии города"
                      type="text"
                      autoComplete="off"
                      placeholder="Ссылки на изображения, каждая с новой строки"
                      register={register(`${cityPath}.photos`)}
                    />
                  </div>
                </div>

                <div className={styles.attractions}>
                  <div className={styles.subHeader}>
                    <h6 className={styles.attractionsTitle}>
                      Достопримечательности · {city.attractions.length}
                    </h6>
                    <button
                      type="button"
                      className={styles.addTrackButton}
                      onClick={() => addAttraction(cityIndex)}
                    >
                      Добавить достопримечательность
                    </button>
                  </div>

                  {city.attractions.length === 0 ? (
                    <p className={styles.subEmpty}>Достопримечательности не добавлены.</p>
                  ) : (
                    <div className={styles.attractionList}>
                      {city.attractions.map((attraction, attractionIndex) => {
                        const attractionPath =
                          `${cityPath}.attractions.${attractionIndex}` as const;

                        return (
                          <div
                            key={attractionIndex}
                            className={styles.attractionCard}
                          >
                            <div className={styles.subHeader}>
                              <span className={styles.attractionTitle}>
                                Достопримечательность {attractionIndex + 1}
                              </span>
                              <button
                                type="button"
                                className={styles.deleteButton}
                                onClick={() =>
                                  removeAttraction(cityIndex, attractionIndex)
                                }
                              >
                                Удалить
                              </button>
                            </div>

                            <div className={styles.fields}>
                              <BoxInput
                                id={`attraction-${dayIndex}-${cityIndex}-${attractionIndex}-title`}
                                label="Название"
                                type="text"
                                autoComplete="off"
                                register={register(`${attractionPath}.title`, {
                                  required: 'Укажите название достопримечательности.',
                                })}
                                validationText={
                                  errors.program?.[dayIndex]?.cityInfo?.[cityIndex]
                                    ?.attractions?.[attractionIndex]?.title?.message ?? ''
                                }
                              />

                              <BoxInput
                                id={`attraction-${dayIndex}-${cityIndex}-${attractionIndex}-image`}
                                label="Ссылка на изображение"
                                type="text"
                                autoComplete="off"
                                register={register(`${attractionPath}.imageUrl`)}
                              />

                              <BoxInput
                                id={`attraction-${dayIndex}-${cityIndex}-${attractionIndex}-url`}
                                label="Ссылка на страницу"
                                type="text"
                                autoComplete="off"
                                register={register(`${attractionPath}.url`)}
                              />

                              <div className={styles.fieldFull}>
                                <BoxTextarea
                                  id={`attraction-${dayIndex}-${cityIndex}-${attractionIndex}-description`}
                                  label="Описание"
                                  type="text"
                                  autoComplete="off"
                                  register={register(`${attractionPath}.description`)}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button type="button" className={styles.addTrackButton} onClick={addCity}>
        Добавить город
      </button>
    </details>
  );
}

/**
 * Редактор вариантов ночёвки одного дня.
 */
function OvernightEditor({ dayIndex }: { dayIndex: number }) {
  const {
    register,
    control,
    trigger,
    getValues,
    setValue,
    formState: { errors },
  } = useFormContext<FormValues>();
  const overnight =
    (useWatch({
      control,
      name: `program.${dayIndex}.overnight`,
    }) as TCampOvernightForm | null | undefined) ?? null;

  const setOvernight = (next: TCampOvernightForm | null) => {
    setValue(`program.${dayIndex}.overnight`, next, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const addOption = () => {
    const current = getValues().program[dayIndex]?.overnight;

    if (!current) {
      return;
    }

    setOvernight({
      ...current,
      options: [...current.options, { ...EMPTY_OVERNIGHT_OPTION }],
    });
    window.setTimeout(() => {
      void trigger();
    }, 0);
  };

  const removeOption = (optionIndex: number) => {
    if (!overnight) {
      return;
    }

    setOvernight({
      ...overnight,
      options: overnight.options.filter((_, index) => index !== optionIndex),
    });
  };

  return (
    <details className={styles.subsection}>
      <summary className={styles.subsectionSummary}>
        Где ночуем · {overnight ? `${overnight.options.length} вариантов` : 'не заполнено'}
      </summary>

      {!overnight ? (
        <>
          <p className={styles.subEmpty}>Блок ночёвки не заполнен.</p>
          <button
            type="button"
            className={styles.addTrackButton}
            onClick={() => setOvernight({ description: '', options: [] })}
          >
            Добавить ночёвку
          </button>
        </>
      ) : (
        <>
          <div className={styles.fieldFull}>
            <BoxTextarea
              id={`overnight-${dayIndex}-description`}
              label="Общее описание ночёвки"
              type="text"
              autoComplete="off"
              register={register(`program.${dayIndex}.overnight.description`)}
            />
          </div>

          {overnight.options.length === 0 ? (
            <p className={styles.subEmpty}>Варианты ночёвки не добавлены.</p>
          ) : (
            <div className={styles.attractionList}>
              {overnight.options.map((option, optionIndex) => {
                const optionPath =
                  `program.${dayIndex}.overnight.options.${optionIndex}` as const;

                return (
                  <div key={optionIndex} className={styles.attractionCard}>
                    <input
                      type="hidden"
                      {...register(`${optionPath}.originalId`)}
                    />

                    <div className={styles.subHeader}>
                      <h6 className={styles.attractionsTitle}>
                        Вариант {optionIndex + 1}
                      </h6>
                      <button
                        type="button"
                        className={styles.deleteButton}
                        onClick={() => removeOption(optionIndex)}
                      >
                        Удалить вариант
                      </button>
                    </div>

                    <div className={styles.fields}>
                      <BoxSelectNew
                        id={`overnight-${dayIndex}-${optionIndex}-type`}
                        label="Тип"
                        options={CAMP_OVERNIGHT_TYPE_OPTIONS}
                        register={register(`${optionPath}.type`)}
                        showEmptyOption={false}
                      />

                      <BoxInput
                        id={`overnight-${dayIndex}-${optionIndex}-title`}
                        label="Название"
                        type="text"
                        autoComplete="off"
                        register={register(`${optionPath}.title`, {
                          required: 'Укажите название варианта ночёвки.',
                        })}
                        validationText={
                          errors.program?.[dayIndex]?.overnight?.options?.[optionIndex]
                            ?.title?.message ?? ''
                        }
                      />

                      <div className={styles.fieldFull}>
                        <BoxTextarea
                          id={`overnight-${dayIndex}-${optionIndex}-description`}
                          label="Описание"
                          type="text"
                          autoComplete="off"
                          register={register(`${optionPath}.description`)}
                        />
                      </div>

                      <BoxInput
                        id={`overnight-${dayIndex}-${optionIndex}-address`}
                        label="Адрес"
                        type="text"
                        autoComplete="off"
                        register={register(`${optionPath}.address`)}
                      />

                      <BoxInput
                        id={`overnight-${dayIndex}-${optionIndex}-price`}
                        label="Стоимость, ₽ за ночь"
                        type="number"
                        autoComplete="off"
                        min={0}
                        step={1}
                        register={register(`${optionPath}.price`)}
                      />

                      <BoxInput
                        id={`overnight-${dayIndex}-${optionIndex}-phone`}
                        label="Телефон"
                        type="text"
                        autoComplete="off"
                        register={register(`${optionPath}.phone`)}
                      />

                      <BoxInput
                        id={`overnight-${dayIndex}-${optionIndex}-website`}
                        label="Сайт"
                        type="text"
                        autoComplete="off"
                        register={register(`${optionPath}.website`)}
                      />

                      <BoxInput
                        id={`overnight-${dayIndex}-${optionIndex}-booking`}
                        label="Ссылка на бронирование"
                        type="text"
                        autoComplete="off"
                        register={register(`${optionPath}.bookingUrl`)}
                      />

                      <div className={styles.fieldFull}>
                        <BoxTextarea
                          id={`overnight-${dayIndex}-${optionIndex}-photos`}
                          label="Фотографии"
                          type="text"
                          autoComplete="off"
                          placeholder="Ссылки на изображения, каждая с новой строки"
                          register={register(`${optionPath}.photos`)}
                        />
                      </div>

                      <BoxInput
                        id={`overnight-${dayIndex}-${optionIndex}-amenities`}
                        label="Удобства"
                        type="text"
                        autoComplete="off"
                        placeholder="Через запятую"
                        register={register(`${optionPath}.amenities`)}
                      />

                      <div className={styles.checkboxField}>
                        <Controller
                          control={control}
                          name={`${optionPath}.isRecommended`}
                          render={({ field }) => (
                            <CheckboxRounded
                              id={`overnight-${dayIndex}-${optionIndex}-recommended`}
                              label="Рекомендуемый вариант"
                              value={field.value}
                              setValue={field.onChange}
                              functional={false}
                            />
                          )}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.addTrackButton}
              onClick={addOption}
            >
              Добавить вариант ночёвки
            </button>
            <button
              type="button"
              className={styles.deleteButton}
              onClick={() => setOvernight(null)}
            >
              Удалить блок ночёвки
            </button>
          </div>
        </>
      )}
    </details>
  );
}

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
    trigger,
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
    window.setTimeout(() => {
      void trigger();
    }, 0);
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
        <BoxInput
          id={`program-${dayIndex}-date`}
          label="Дата"
          type="date"
          autoComplete="off"
          register={register(`program.${dayIndex}.date`, {
            required: 'Укажите дату дня.',
          })}
          validationText={errors.program?.[dayIndex]?.date?.message ?? ''}
        />

        <BoxInput
          id={`program-${dayIndex}-title`}
          label="Название дня"
          type="text"
          autoComplete="off"
          register={register(`program.${dayIndex}.title`, {
            required: 'Укажите название дня.',
          })}
          validationText={errors.program?.[dayIndex]?.title?.message ?? ''}
        />

        <div className={styles.fieldFull}>
          <BoxTextarea
            id={`program-${dayIndex}-description`}
            label="Описание дня"
            type="text"
            autoComplete="off"
            register={register(`program.${dayIndex}.description`)}
          />
        </div>

        <BoxInput
          id={`program-${dayIndex}-distance`}
          label="Дистанция, км"
          type="number"
          autoComplete="off"
          min={0}
          step={0.1}
          register={register(`program.${dayIndex}.distance`)}
        />

        <BoxInput
          id={`program-${dayIndex}-ascent`}
          label="Набор высоты, м"
          type="number"
          autoComplete="off"
          min={0}
          step={1}
          register={register(`program.${dayIndex}.ascent`)}
        />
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
                    <BoxInput
                      id={`${trackPath}-title`}
                      label="Название варианта"
                      type="text"
                      autoComplete="off"
                      placeholder="Например, Хард или Лайт"
                      register={register(`${trackPath}.title`, {
                        required: 'Укажите название трека.',
                      })}
                      validationText={
                        errors.program?.[dayIndex]?.tracks?.[trackIndex]?.title?.message ??
                        ''
                      }
                    />

                    <div className={styles.fieldFull}>
                      <BoxTextarea
                        id={`${trackPath}-description`}
                        label="Описание варианта"
                        type="text"
                        autoComplete="off"
                        register={register(`${trackPath}.description`)}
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

      <CityInfoEditor dayIndex={dayIndex} />
      <OvernightEditor dayIndex={dayIndex} />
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
    trigger,
    formState: { errors },
  } = methods;
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'program',
  });
  const { clearDraft } = useFormDraft({
    key: `${lcSuffixCampModeration}edit-${urlSlug}-program`,
    form: methods,
  });

  useEffect(() => {
    void trigger();
  }, [trigger]);

  const onSubmit = handleSubmit(async ({ program }) => {
    setIsBusy(true);

    try {
      const response = await updateCampProgram({ urlSlug, program });

      if (!response.ok || !response.data) {
        toast.error(response.message);
        return;
      }

      reset({ program: response.data });
      clearDraft();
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
            onClick={() => {
              append({ ...EMPTY_DAY, tracks: [] });
              window.setTimeout(() => {
                void trigger();
              }, 0);
            }}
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
