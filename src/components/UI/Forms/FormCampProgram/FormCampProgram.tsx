'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Controller,
  type FieldErrors,
  type FieldPath,
  FormProvider,
  useFieldArray,
  useForm,
  useFormContext,
  useWatch,
} from 'react-hook-form';
import { toast } from 'sonner';

import { updateCampProgram } from '@/actions/camps';
import AddRemoveSquareButtonGroup from '@/components/AddRemoveSquareButtonGroup/AddRemoveSquareButtonGroup';
import AddRemoveSquareButton from '@/components/UI/Buttons/AddRemoveSquareButton';
import BlockUploadImage from '@/components/UI/BlockUploadImage/BlockUploadImage';
import BlockUploadTrack from '@/components/UI/BlockUploadTrack/BlockUploadTrack';
import BoxInput from '@/components/UI/BoxInput/BoxInput';
import BoxSelectNew from '@/components/UI/BoxSelect/BoxSelectNew';
import BoxTextarea from '@/components/UI/BoxTextarea/BoxTextarea';
import CheckboxRounded from '@/components/UI/CheckboxRounded/CheckboxRounded';
import CityAutocomplete from '@/components/UI/CityAutocomplete/CityAutocomplete';
import LocationMapPicker from '@/components/UI/LocationMapPicker/LocationMapPicker';
import TabLabels from '@/components/UI/TabLabels/TabLabels';
import {
  CAMP_OVERNIGHT_OPTION_LABELS,
  CAMP_OVERNIGHT_OPTION_TYPES,
} from '@/constants/camps';
import { lcSuffixCampModeration } from '@/constants/local-storage';
import { defaultTrailMapCenter } from '@/constants/trail';
import { useFileUpload } from '@/hooks/useFileUpload';
import { useFormDraft } from '@/hooks/useFormDraft';
import { getCampDayCityInfo } from '@/libs/utils/camps';
import {
  getCampDayStatsFromTrackStats,
  getCampTrackStats,
} from '@/libs/utils/camp-track';
import type {
  TCampAttractionForm,
  TCampCityInfoForm,
  TCampOvernightOptionForm,
  TCampOvernightForm,
  TCampProgramDayForm,
  TCampTrackForm,
} from '@/types/camp-form';
import type { TCityData } from '@/types/city';
import type { TGeoPoint } from '@/types/trail-location';
import styles from './FormCampProgram.module.css';

type FormValues = {
  program: TCampProgramDayForm[];
};

type Props = {
  urlSlug: string;
  initialProgram: TCampProgramDayForm[];
  startDate: string;
  endDate: string;
};

const EMPTY_TRACK: TCampTrackForm = {
  originalTrackId: '',
  title: '',
  description: '',
  imageUrl: '',
  imageTicket: '',
  trackGPX: '',
  trackGPXTicket: '',
};

const EMPTY_CITY: TCampCityInfoForm = {
  name: '',
  cityData: null,
  description: '',
  photoUrl: '',
  photoTicket: '',
  attractions: [],
};

const EMPTY_ATTRACTION = {
  title: '',
  description: '',
  imageUrl: '',
  imageTicket: '',
  locationData: null,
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
  photoUrl: '',
  photoTicket: '',
  locationData: null,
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
  culturalProgram: '',
  distance: '',
  ascent: '',
  distanceManual: false,
  ascentManual: false,
  tracks: [],
  cityInfo: null,
  overnight: null,
};

/**
 * Возвращает следующую календарную дату в формате YYYY-MM-DD.
 */
function getNextDayDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (!match) {
    return '';
  }

  const nextDate = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1)
  );

  return nextDate.toISOString().slice(0, 10);
}

function getFirstErrorMessage(errors: unknown): string | null {
  if (!errors || typeof errors !== 'object') {
    return null;
  }

  if ('message' in errors) {
    const message = (errors as { message?: unknown }).message;

    if (typeof message === 'string' && message) {
      return message;
    }
  }

  for (const [key, value] of Object.entries(errors)) {
    if (key === 'ref') {
      continue;
    }

    const message = getFirstErrorMessage(value);

    if (message) {
      return message;
    }
  }

  return null;
}

function getFirstErrorPath(
  errors: unknown,
  path: string[] = []
): string[] | null {
  if (!errors || typeof errors !== 'object') {
    return null;
  }

  if ('message' in errors) {
    const message = (errors as { message?: unknown }).message;

    if (typeof message === 'string' && message) {
      return path;
    }
  }

  for (const [key, value] of Object.entries(errors)) {
    if (key === 'ref') {
      continue;
    }

    const errorPath = getFirstErrorPath(value, [...path, key]);

    if (errorPath) {
      return errorPath;
    }
  }

  return null;
}

function stripUploadTicketsFromProgramDraft(values: FormValues): FormValues {
  return {
    program: (values.program ?? []).map((day) => {
      const city = getCampDayCityInfo(
        day.cityInfo as TCampCityInfoForm | TCampCityInfoForm[] | null | undefined
      );

      return {
        ...day,
        tracks: (day.tracks ?? []).map((track) => ({
          ...track,
          imageTicket: '',
          trackGPXTicket: '',
        })),
        cityInfo: city
          ? {
              ...city,
              photoTicket: '',
              attractions: (city.attractions ?? []).map((attraction) => ({
                ...attraction,
                imageTicket: '',
              })),
            }
          : null,
        overnight: day.overnight
          ? {
              ...day.overnight,
              options: (day.overnight.options ?? []).map((option) => ({
                ...option,
                photoTicket: '',
              })),
            }
          : null,
      };
    }),
  };
}

type TProgramImageUploadError = {
  dayIndex: number;
  path: FieldPath<FormValues>;
  anchorId: string;
  fieldMessage: string;
  message: string;
};

function getProgramImageUploadError(message: string): TProgramImageUploadError | null {
  const detail = message.includes(':')
    ? message.slice(message.indexOf(':') + 1).trim()
    : message;
  const suffix = /не найден/i.test(detail)
    ? 'Файл не найден. Загрузите изображение снова.'
    : 'Не удалось сохранить изображение. Загрузите его снова.';

  const trackMatch =
    /день\s+(\d+),\s*заезд\s+(\d+),\s*изображение(?:\s+заезда)?:/i.exec(message);

  if (trackMatch) {
    const dayIndex = Number(trackMatch[1]) - 1;
    const trackIndex = Number(trackMatch[2]) - 1;

    return {
      dayIndex,
      path: `program.${dayIndex}.tracks.${trackIndex}.imageTicket`,
      anchorId: `track-${dayIndex}-${trackIndex}-image`,
      fieldMessage: suffix,
      message: `День ${dayIndex + 1}, заезд ${trackIndex + 1}: ${suffix}`,
    };
  }

  const cityMatch = /день\s+(\d+),\s*город,\s*фото города:/i.exec(message);

  if (cityMatch) {
    const dayIndex = Number(cityMatch[1]) - 1;

    return {
      dayIndex,
      path: `program.${dayIndex}.cityInfo.photoTicket`,
      anchorId: `city-${dayIndex}-photo`,
      fieldMessage: suffix,
      message: `День ${dayIndex + 1}, фото города: ${suffix}`,
    };
  }

  const attractionMatch =
    /день\s+(\d+),\s*город,\s*достопримечательность\s+(\d+),\s*изображение:/i.exec(
      message
    );

  if (attractionMatch) {
    const dayIndex = Number(attractionMatch[1]) - 1;
    const attractionIndex = Number(attractionMatch[2]) - 1;

    return {
      dayIndex,
      path:
        `program.${dayIndex}.cityInfo.attractions.${attractionIndex}.imageTicket` as FieldPath<FormValues>,
      anchorId: `attraction-${dayIndex}-0-${attractionIndex}-image`,
      fieldMessage: suffix,
      message: `День ${dayIndex + 1}, достопримечательность ${attractionIndex + 1}: ${suffix}`,
    };
  }

  const overnightMatch =
    /день\s+(\d+),\s*ночёвка\s+(\d+),\s*фотография:/i.exec(message);

  if (overnightMatch) {
    const dayIndex = Number(overnightMatch[1]) - 1;
    const optionIndex = Number(overnightMatch[2]) - 1;

    return {
      dayIndex,
      path:
        `program.${dayIndex}.overnight.options.${optionIndex}.photoTicket` as FieldPath<FormValues>,
      anchorId: `overnight-${dayIndex}-${optionIndex}-photo`,
      fieldMessage: suffix,
      message: `День ${dayIndex + 1}, вариант ночёвки ${optionIndex + 1}: ${suffix}`,
    };
  }

  return null;
}

type DayEditorProps = {
  dayIndex: number;
  totalDays: number;
  urlSlug: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
};

/**
 * Редактор городов и достопримечательностей одного дня.
 */
function CityInfoEditor({
  dayIndex,
  urlSlug,
}: {
  dayIndex: number;
  urlSlug: string;
}) {
  const {
    register,
    control,
    trigger,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<FormValues>();
  const cityValue = useWatch({
    control,
    name: `program.${dayIndex}.cityInfo`,
  });
  const city = getCampDayCityInfo(
    cityValue as TCampCityInfoForm | TCampCityInfoForm[] | null | undefined
  );
  const cities = city ? [city] : [];
  const { uploadFile: uploadImage, isUploadingFiles: isUploadingImages } = useFileUpload({
    uploadKind: 'image',
    entity: 'camp',
    mode: 'edit',
    scopeId: urlSlug,
  });
  const [mapPickerTarget, setMapPickerTarget] = useState<{
    cityIndex: number;
    attractionIndex: number;
  } | null>(null);
  const closeAttractionMapPicker = useCallback(() => setMapPickerTarget(null), []);
  const mapPickerAttraction = mapPickerTarget
    ? cities[mapPickerTarget.cityIndex]?.attractions[mapPickerTarget.attractionIndex] ?? null
    : null;
  const mapPickerLocation = mapPickerAttraction?.locationData ?? null;
  const mapPickerCity =
    mapPickerLocation?.city ??
    (mapPickerTarget ? cities[mapPickerTarget.cityIndex]?.cityData ?? null : null);
  const mapPickerPoint = mapPickerLocation?.point ?? null;
  const mapPickerCenter: TGeoPoint =
    mapPickerPoint ??
    (mapPickerCity ? { lat: mapPickerCity.lat, lon: mapPickerCity.lon } : null) ??
    defaultTrailMapCenter;
  const mapPickerZoom = mapPickerPoint ? 15 : mapPickerCity ? 12 : 8;

  const setCities = (next: TCampCityInfoForm[]) => {
    setValue(`program.${dayIndex}.cityInfo`, next[0] ?? null, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const addCity = () => {
    if (city) {
      return;
    }

    setCities([...cities, { ...EMPTY_CITY, attractions: [] }]);
    window.setTimeout(() => {
      void trigger();
    }, 0);
  };
  const removeCity = (cityIndex: number) => {
    if (
      !window.confirm(
        'Удалить город? Вместе с ним будут удалены достопримечательности.'
      )
    ) {
      return;
    }

    setCities(cities.filter((_, index) => index !== cityIndex));
  };

  const updateCity = (cityIndex: number, updates: Partial<TCampCityInfoForm>) => {
    setCities(
      cities.map((city, index) =>
        index === cityIndex ? { ...city, ...updates } : city
      )
    );
  };

  const updateAttraction = (
    cityIndex: number,
    attractionIndex: number,
    updates: Partial<TCampAttractionForm>
  ) => {
    setCities(
      cities.map((city, index) =>
        index === cityIndex
          ? {
              ...city,
              attractions: city.attractions.map((attraction, currentIndex) =>
                currentIndex === attractionIndex
                  ? { ...attraction, ...updates }
                  : attraction
              ),
            }
          : city
      )
    );
  };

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
    if (!window.confirm('Удалить достопримечательность?')) {
      return;
    }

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

  const handleAttractionMapPointSelect = (point: TGeoPoint, city: TCityData) => {
    if (!mapPickerTarget) {
      return;
    }

    updateAttraction(mapPickerTarget.cityIndex, mapPickerTarget.attractionIndex, {
      locationData: { city, point },
    });
    setMapPickerTarget(null);
  };

  const attractionsCount = cities.reduce(
    (count, city) => count + city.attractions.length,
    0
  );
  const cityInfoErrors = errors.program?.[dayIndex]?.cityInfo;
  const hasCitySectionErrors = Boolean(
    cityInfoErrors?.name || cityInfoErrors?.photoTicket
  );
  const hasAttractionErrors =
    Array.isArray(cityInfoErrors?.attractions) &&
    cityInfoErrors.attractions.some(Boolean);

  return (
    <>
      <details className={styles.section}>
        <summary
          className={`${styles.sectionSummary}${
            hasCitySectionErrors ? ` ${styles.sectionSummaryError}` : ''
          }`}
        >
          Город
      </summary>

      {cities.length === 0 ? (
        <p className={styles.subEmpty}>Город не добавлен.</p>
      ) : (
        <div className={styles.cityList}>
          {cities.map((city, cityIndex) => {
            const cityPath = `program.${dayIndex}.cityInfo` as const;

            return (
              <Fragment key={cityIndex}>
                <div className={styles.subHeader}>
                  <h5 className={styles.subTitle}>Город</h5>
                  <AddRemoveSquareButtonGroup label="Удалить город">
                    <AddRemoveSquareButton
                      action="delete"
                      alt="Удалить город"
                      actionFunction={() => removeCity(cityIndex)}
                    />
                  </AddRemoveSquareButtonGroup>
                </div>

                <div className={styles.fields}>
                  <Controller
                    control={control}
                    name={`program.${dayIndex}.cityInfo.name`}
                    rules={{
                      required: 'Укажите название города.',
                      validate: (value) =>
                        value.trim().length > 0 || 'Укажите название города.',
                    }}
                    render={({ field, fieldState }) => (
                      <CityAutocomplete
                        id={`city-${dayIndex}-${cityIndex}-name`}
                        label="Город"
                        value={city.name}
                        cityData={city.cityData ?? null}
                        onChange={(value, cityData) => {
                          field.onChange(value);
                          updateCity(cityIndex, { name: value, cityData });
                        }}
                        onBlur={field.onBlur}
                        placeholder="Например, Нальчик"
                        loading={isUploadingImages}
                        validationText={
                          fieldState.error?.message ||
                          (city.cityData ? '' : 'Выберите город из списка.')
                        }
                      />
                    )}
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
                    <BlockUploadImage
                      id={`city-${dayIndex}-photo`}
                      title="Фото города"
                      existingUrl={city.photoUrl || null}
                      ticket={city.photoTicket || null}
                      setTicket={(ticket) => {
                        updateCity(cityIndex, { photoTicket: ticket ?? '' });
                        clearErrors(`program.${dayIndex}.cityInfo.photoTicket`);
                      }}
                      uploadImage={uploadImage}
                      isLoading={isUploadingImages}
                      validationText={
                        errors.program?.[dayIndex]?.cityInfo?.photoTicket?.message ?? ''
                      }
                    />
                  </div>
                </div>

              </Fragment>
            );
          })}
        </div>
      )}

      {!city && (
        <AddRemoveSquareButtonGroup label="Добавить город">
          <AddRemoveSquareButton
            action="add"
            alt="Добавить город"
            actionFunction={addCity}
          />
        </AddRemoveSquareButtonGroup>
      )}
      </details>

      <details className={styles.section}>
        <summary
          className={`${styles.sectionSummary}${
            hasAttractionErrors ? ` ${styles.sectionSummaryError}` : ''
          }`}
        >
          Достопримечательности · {attractionsCount}
        </summary>

        {cities.length === 0 ? (
          <p className={styles.subEmpty}>
            Сначала добавьте город, затем достопримечательности.
          </p>
        ) : (
          <div className={`${styles.attractionList} ${styles.cityAttractionList}`}>
            {cities.map((city, cityIndex) => {
              const cityPath = `program.${dayIndex}.cityInfo` as const;

              return (
                <Fragment key={cityIndex}>
                  <div className={styles.subHeader}>
                    <h5 className={styles.subTitle}>
                      {city.name}
                    </h5>
                    <AddRemoveSquareButtonGroup label="Добавить достопримечательность">
                      <AddRemoveSquareButton
                        action="add"
                        alt="Добавить достопримечательность"
                        actionFunction={() => addAttraction(cityIndex)}
                      />
                    </AddRemoveSquareButtonGroup>
                  </div>

                  {city.attractions.length === 0 ? (
                    <p className={styles.subEmpty}>Достопримечательности не добавлены.</p>
                  ) : (
                    city.attractions.map((attraction, attractionIndex) => {
                      const attractionPath =
                        `${cityPath}.attractions.${attractionIndex}` as const;

                      return (
                        <Fragment key={attractionIndex}>
                          <div className={styles.subHeader}>
                            <span className={styles.attractionTitle}>
                              Достопримечательность {attractionIndex + 1}
                            </span>
                            <AddRemoveSquareButtonGroup label="Удалить">
                              <AddRemoveSquareButton
                                action="delete"
                                alt="Удалить достопримечательность"
                                actionFunction={() =>
                                  removeAttraction(cityIndex, attractionIndex)
                                }
                              />
                            </AddRemoveSquareButtonGroup>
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
                                errors.program?.[dayIndex]?.cityInfo?.attractions?.[
                                  attractionIndex
                                ]?.title?.message ?? ''
                              }
                            />

                            <div className={styles.fieldFull}>
                              <BlockUploadImage
                                id={`attraction-${dayIndex}-${cityIndex}-${attractionIndex}-image`}
                                title="Изображение достопримечательности"
                                existingUrl={attraction.imageUrl || null}
                                ticket={attraction.imageTicket || null}
                                setTicket={(ticket) => {
                                  updateAttraction(cityIndex, attractionIndex, {
                                    imageTicket: ticket ?? '',
                                  });
                                  clearErrors(
                                    `program.${dayIndex}.cityInfo.attractions.${attractionIndex}.imageTicket`
                                  );
                                }}
                                uploadImage={uploadImage}
                                isLoading={isUploadingImages}
                                validationText={
                                  errors.program?.[dayIndex]?.cityInfo?.attractions?.[
                                    attractionIndex
                                  ]?.imageTicket?.message ?? ''
                                }
                              />
                            </div>

                            <div className={styles.field}>
                              <label
                                htmlFor={`attraction-${dayIndex}-${cityIndex}-${attractionIndex}-map`}
                              >
                                Точка на карте
                              </label>
                              <button
                                type="button"
                                id={`attraction-${dayIndex}-${cityIndex}-${attractionIndex}-map`}
                                className={styles.mapButton}
                                onClick={() =>
                                  setMapPickerTarget({ cityIndex, attractionIndex })
                                }
                              >
                                {attraction.locationData?.point
                                  ? `${attraction.locationData.point.lat.toFixed(4)}, ${attraction.locationData.point.lon.toFixed(4)}`
                                  : attraction.locationData?.city?.locality ??
                                    'Выбрать на карте'}
                              </button>
                            </div>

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

                          {attractionIndex < city.attractions.length - 1 && (
                            <div className={styles.separator} aria-hidden="true" />
                          )}
                        </Fragment>
                      );
                    })
                  )}
                </Fragment>
              );
            })}
          </div>
        )}
      </details>

      {mapPickerAttraction && (
        <LocationMapPicker
          title={`Точка достопримечательности: ${
            mapPickerAttraction.title.trim() || 'без названия'
          }`}
          center={mapPickerCenter}
          zoom={mapPickerZoom}
          initialPoint={mapPickerPoint}
          initialCity={mapPickerCity}
          onClose={closeAttractionMapPicker}
          onSelect={handleAttractionMapPointSelect}
        />
      )}
    </>
  );
}

/**
 * Редактор вариантов ночёвки одного дня.
 */
function OvernightEditor({
  dayIndex,
  urlSlug,
}: {
  dayIndex: number;
  urlSlug: string;
}) {
  const {
    register,
    control,
    trigger,
    getValues,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<FormValues>();
  const overnight =
    (useWatch({
      control,
      name: `program.${dayIndex}.overnight`,
    }) as TCampOvernightForm | null | undefined) ?? null;
  const { uploadFile: uploadImage, isUploadingFiles: isUploadingImages } = useFileUpload({
    uploadKind: 'image',
    entity: 'camp',
    mode: 'edit',
    scopeId: urlSlug,
  });
  const [mapPickerOptionIndex, setMapPickerOptionIndex] = useState<number | null>(
    null
  );
  const closeMapPicker = useCallback(() => setMapPickerOptionIndex(null), []);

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

    if (!window.confirm('Удалить вариант ночёвки?')) {
      return;
    }

    setOvernight({
      ...overnight,
      options: overnight.options.filter((_, index) => index !== optionIndex),
    });
  };

  const updateOption = (
    optionIndex: number,
    updates: Partial<TCampOvernightOptionForm>
  ) => {
    if (!overnight) {
      return;
    }

    setOvernight({
      ...overnight,
      options: overnight.options.map((option, index) =>
        index === optionIndex ? { ...option, ...updates } : option
      ),
    });
  };

  const mapPickerOption =
    mapPickerOptionIndex !== null
      ? overnight?.options[mapPickerOptionIndex] ?? null
      : null;
  const mapPickerPoint = mapPickerOption?.locationData?.point ?? null;
  const mapPickerCity = mapPickerOption?.locationData?.city ?? null;
  const mapPickerCenter: TGeoPoint =
    mapPickerPoint ??
    (mapPickerCity ? { lat: mapPickerCity.lat, lon: mapPickerCity.lon } : null) ??
    defaultTrailMapCenter;
  const mapPickerZoom = mapPickerPoint ? 13 : mapPickerCity ? 12 : 8;

  const handleMapPointSelect = (point: TGeoPoint, city: TCityData) => {
    if (mapPickerOptionIndex === null) {
      return;
    }

    const currentOption = overnight?.options[mapPickerOptionIndex];
    updateOption(mapPickerOptionIndex, {
      locationData: { city, point },
      ...(!currentOption?.address?.trim() ? { address: city.locality } : {}),
    });
    setMapPickerOptionIndex(null);
  };
  const hasOvernightErrors = Boolean(errors.program?.[dayIndex]?.overnight);

  return (
    <details className={styles.section}>
      <summary
        className={`${styles.sectionSummary}${
          hasOvernightErrors ? ` ${styles.sectionSummaryError}` : ''
        }`}
      >
        Где ночуем · {overnight ? `${overnight.options.length} вариантов` : 'не заполнено'}
      </summary>

      {!overnight ? (
        <>
          <p className={styles.subEmpty}>Блок ночёвки не заполнен.</p>
          <AddRemoveSquareButtonGroup label="Добавить ночёвку">
            <AddRemoveSquareButton
              action="add"
              alt="Добавить ночёвку"
              actionFunction={() => setOvernight({ description: '', options: [] })}
            />
          </AddRemoveSquareButtonGroup>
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
                      <AddRemoveSquareButtonGroup label="Удалить вариант">
                        <AddRemoveSquareButton
                          action="delete"
                          alt="Удалить вариант ночёвки"
                          actionFunction={() => removeOption(optionIndex)}
                        />
                      </AddRemoveSquareButtonGroup>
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
                        readOnly
                        placeholder="Определится по точке на карте"
                        register={register(`${optionPath}.address`)}
                        validationText={
                          option.locationData?.city && option.locationData.point
                            ? ''
                            : 'Выберите точку на карте.'
                        }
                      />

                      <div className={styles.field}>
                        <label htmlFor={`overnight-${dayIndex}-${optionIndex}-map`}>
                          Точка на карте
                        </label>
                        <button
                          type="button"
                          id={`overnight-${dayIndex}-${optionIndex}-map`}
                          className={styles.mapButton}
                          onClick={() => setMapPickerOptionIndex(optionIndex)}
                        >
                          {option.locationData?.point
                            ? `${option.locationData.point.lat.toFixed(4)}, ${option.locationData.point.lon.toFixed(4)}`
                            : option.locationData?.city?.locality ?? 'Выбрать на карте'}
                        </button>
                      </div>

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
                        <BlockUploadImage
                          id={`overnight-${dayIndex}-${optionIndex}-photo`}
                          title="Фото варианта"
                          existingUrl={option.photoUrl || null}
                          ticket={option.photoTicket || null}
                          setTicket={(ticket) => {
                            updateOption(optionIndex, {
                              photoTicket: ticket ?? '',
                            });
                            clearErrors(
                              `program.${dayIndex}.overnight.options.${optionIndex}.photoTicket`
                            );
                          }}
                          uploadImage={uploadImage}
                          isLoading={isUploadingImages}
                          validationText={
                            errors.program?.[dayIndex]?.overnight?.options?.[
                              optionIndex
                            ]?.photoTicket?.message ?? ''
                          }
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
            <AddRemoveSquareButtonGroup label="Добавить вариант ночёвки">
              <AddRemoveSquareButton
                action="add"
                alt="Добавить вариант ночёвки"
                actionFunction={addOption}
              />
            </AddRemoveSquareButtonGroup>
            <AddRemoveSquareButtonGroup label="Удалить блок ночёвки">
              <AddRemoveSquareButton
                action="delete"
                alt="Удалить блок ночёвки"
                actionFunction={() => {
                  if (
                    window.confirm(
                      'Удалить блок ночёвки вместе со всеми вариантами?'
                    )
                  ) {
                    setOvernight(null);
                  }
                }}
              />
            </AddRemoveSquareButtonGroup>
          </div>
        </>
      )}
      {mapPickerOption && (
        <LocationMapPicker
          title="Точка ночёвки"
          center={mapPickerCenter}
          zoom={mapPickerZoom}
          initialPoint={mapPickerPoint}
          initialCity={mapPickerCity}
          onClose={closeMapPicker}
          onSelect={handleMapPointSelect}
        />
      )}
    </details>
  );
}

/**
 * Карточка одного дня программы с заездами.
 */
function ProgramDayEditor({
  dayIndex,
  totalDays,
  urlSlug,
  startDate,
  endDate,
  isActive,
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
    clearErrors,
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
  const { uploadFile: uploadImage, isUploadingFiles: isUploadingImages } = useFileUpload({
    uploadKind: 'image',
    entity: 'camp',
    mode: 'edit',
    scopeId: urlSlug,
  });
  const trackList = tracks ?? [];
  const [isRecalculatingStats, setIsRecalculatingStats] = useState(false);
  const distanceManual = Boolean(
    useWatch({ control, name: `program.${dayIndex}.distanceManual` })
  );
  const ascentManual = Boolean(
    useWatch({ control, name: `program.${dayIndex}.ascentManual` })
  );
  const hasManualStats = distanceManual || ascentManual;

  const resetManualStats = async () => {
    const day = getValues().program[dayIndex];
    const hasPendingTrack = (day?.tracks ?? []).some((track) =>
      Boolean(track.trackGPXTicket)
    );
    const trackGPX =
      (day?.tracks ?? []).find((track) => Boolean(track.trackGPX))?.trackGPX ?? null;

    setIsRecalculatingStats(true);

    try {
      let stats = null;

      if (!hasPendingTrack && trackGPX) {
        stats = await getCampTrackStats(trackGPX);
      }

      const dayStats = getCampDayStatsFromTrackStats(stats);

      setValue(`program.${dayIndex}.distanceManual`, false, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue(`program.${dayIndex}.ascentManual`, false, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue(
        `program.${dayIndex}.distance`,
        dayStats.distance !== null ? String(dayStats.distance) : '',
        { shouldDirty: true, shouldValidate: true }
      );
      setValue(
        `program.${dayIndex}.ascent`,
        dayStats.ascent !== null ? String(dayStats.ascent) : '',
        { shouldDirty: true, shouldValidate: true }
      );

      if (hasPendingTrack || !trackGPX) {
        toast.info('Значения из заезда будут рассчитаны после сохранения.');
      } else if (!stats) {
        toast.error('Не удалось рассчитать характеристики заезда.');
      } else {
        toast.success('Ручные значения сброшены.');
      }
    } finally {
      setIsRecalculatingStats(false);
    }
  };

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
    if (!window.confirm('Удалить заезд?')) {
      return;
    }

    const dayTracks = getValues().program[dayIndex]?.tracks ?? [];
    setValue(
      `program.${dayIndex}.tracks`,
      dayTracks.filter((_, index) => index !== trackIndex),
      { shouldDirty: true, shouldValidate: true }
    );
  };

  return (
    <div
      className={styles.day}
      id={`camp-day-panel-${dayIndex}`}
      role="tabpanel"
      aria-labelledby={`camp-day-tab-${dayIndex}`}
      hidden={!isActive}
    >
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
          <AddRemoveSquareButtonGroup label="Удалить">
            <AddRemoveSquareButton
              action="delete"
              alt="Удалить день"
              actionFunction={onRemove}
            />
          </AddRemoveSquareButtonGroup>
        </div>
      </div>

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Основные сведения</h3>
        <div className={styles.fields}>
        <BoxInput
          id={`program-${dayIndex}-date`}
          label="Дата"
          type="date"
          autoComplete="off"
          min={startDate}
          max={endDate}
          register={register(`program.${dayIndex}.date`, {
            required: 'Укажите дату дня.',
            validate: (value) => {
              if (startDate && value < startDate) {
                return 'Дата дня не может быть раньше даты начала сбора.';
              }
              if (endDate && value > endDate) {
                return 'Дата дня не может быть позже даты окончания сбора.';
              }
              return true;
            },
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

        <div className={styles.fieldFull}>
          <BoxTextarea
            id={`program-${dayIndex}-cultural-program`}
            label="Культурная программа"
            type="text"
            autoComplete="off"
            minRows={2}
            placeholder="Экскурсии, прогулки и другие культурные активности дня"
            register={register(`program.${dayIndex}.culturalProgram`)}
          />
        </div>

        <BoxInput
          id={`program-${dayIndex}-distance`}
          label="Дистанция, км"
          type="number"
          autoComplete="off"
          min={0}
          step={0.1}
          register={register(`program.${dayIndex}.distance`, {
            onChange: () =>
              setValue(`program.${dayIndex}.distanceManual`, true, {
                shouldDirty: true,
              }),
          })}
        />

        <BoxInput
          id={`program-${dayIndex}-ascent`}
          label="Набор высоты, м"
          type="number"
          autoComplete="off"
          min={0}
          step={1}
          register={register(`program.${dayIndex}.ascent`, {
            onChange: () =>
              setValue(`program.${dayIndex}.ascentManual`, true, {
                shouldDirty: true,
              }),
          })}
        />

        <div className={`${styles.fieldFull} ${styles.statsMeta}`}>
          <span>
            {hasManualStats
              ? 'Ручные значения имеют приоритет над данными заезда.'
              : 'Дистанция и набор высоты берутся из первого заезда с GPX.'}
          </span>
          {hasManualStats && (
            <button
              type="button"
              className={styles.resetStatsButton}
              disabled={isRecalculatingStats}
              onClick={() => void resetManualStats()}
            >
              {isRecalculatingStats ? 'Пересчёт…' : 'Сбросить ручные значения'}
            </button>
          )}
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.tracksHeader}>
          <h3 className={styles.sectionTitle}>Заезды дня</h3>
          <span className={styles.count}>Вариантов: {trackList.length}</span>
        </div>

        {trackList.length === 0 ? (
          <p className={styles.tracksEmpty}>
            Заездов пока нет. Можно добавить один или несколько вариантов.
          </p>
        ) : (
          <div className={styles.trackList}>
            {trackList.map((track, trackIndex) => {
              const trackPath = `program.${dayIndex}.tracks.${trackIndex}` as const;

              return (
                <Fragment key={`${track.originalTrackId}-${trackIndex}`}>
                  <div className={styles.track}>
                  <input type="hidden" {...register(`${trackPath}.originalTrackId`)} />
                  <input type="hidden" {...register(`${trackPath}.trackGPX`)} />
                  <input type="hidden" {...register(`${trackPath}.trackGPXTicket`)} />

                  <div className={styles.trackHeader}>
                    <h5 className={styles.trackTitle}>Заезд {trackIndex + 1}</h5>
                    <AddRemoveSquareButtonGroup label="Удалить заезд">
                      <AddRemoveSquareButton
                        action="delete"
                        alt="Удалить заезд"
                        actionFunction={() => removeTrack(trackIndex)}
                      />
                    </AddRemoveSquareButtonGroup>
                  </div>

                  <div className={styles.fields}>
                    <BoxInput
                      id={`${trackPath}-title`}
                      label="Название варианта"
                      type="text"
                      autoComplete="off"
                      placeholder="Например, Хард или Лайт"
                      register={register(`${trackPath}.title`, {
                        required: 'Укажите название заезда.',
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

                    <div className={styles.fieldFull}>
                      <BlockUploadImage
                        id={`track-${dayIndex}-${trackIndex}-image`}
                        title="Изображение заезда"
                        existingUrl={track.imageUrl || null}
                        ticket={track.imageTicket || null}
                        setTicket={(ticket) => {
                          setValue(`${trackPath}.imageTicket`, ticket ?? '', {
                            shouldDirty: true,
                            shouldValidate: true,
                          });
                          clearErrors(`${trackPath}.imageTicket`);
                        }}
                        uploadImage={uploadImage}
                        isLoading={isUploadingImages}
                        validationText={
                          errors.program?.[dayIndex]?.tracks?.[trackIndex]?.imageTicket
                            ?.message ?? ''
                        }
                      />
                    </div>
                  </div>

                  <BlockUploadTrack
                    title="GPX-заезд"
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

                  {trackIndex < trackList.length - 1 && (
                    <div className={styles.separator} aria-hidden="true" />
                  )}
                </Fragment>
              );
            })}
          </div>
        )}

        <AddRemoveSquareButtonGroup label="Добавить заезд">
          <AddRemoveSquareButton
            action="add"
            alt="Добавить заезд"
            actionFunction={addTrack}
          />
        </AddRemoveSquareButtonGroup>
      </section>

      <CityInfoEditor dayIndex={dayIndex} urlSlug={urlSlug} />
      <OvernightEditor dayIndex={dayIndex} urlSlug={urlSlug} />
    </div>
  );
}

/**
 * Редактор программы сбора по дням.
 */
export default function FormCampProgram({
  urlSlug,
  initialProgram,
  startDate,
  endDate,
}: Props) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [activeDayIndex, setActiveDayIndex] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const methods = useForm<FormValues>({
    defaultValues: { program: initialProgram },
    mode: 'all',
  });
  const {
    handleSubmit,
    reset,
    control,
    trigger,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { errors, submitCount },
  } = methods;
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'program',
  });
  const { clearDraft } = useFormDraft({
    key: `${lcSuffixCampModeration}edit-${urlSlug}-program`,
    form: methods,
    sanitize: stripUploadTicketsFromProgramDraft,
  });

  useEffect(() => {
    if (!startDate) {
      return;
    }

    const program = getValues('program');

    if (!Array.isArray(program)) {
      return;
    }

    let hasLegacyCityFormat = false;

    program.forEach((day, index) => {
      const legacyCityInfo = (day as unknown as {
        cityInfo?: TCampCityInfoForm | TCampCityInfoForm[] | null;
      }).cityInfo;

      if (Array.isArray(legacyCityInfo)) {
        setValue(`program.${index}.cityInfo`, legacyCityInfo[0] ?? null, {
          shouldDirty: true,
        });
        hasLegacyCityFormat = true;
      }

      if (!day.date) {
        setValue(`program.${index}.date`, startDate, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }
    });

    if (hasLegacyCityFormat) {
      window.setTimeout(() => {
        void trigger();
      }, 0);
    }
  }, [getValues, setValue, startDate, trigger]);

  useEffect(() => {
    void trigger();
  }, [trigger]);

  const activeIndex = fields.length > 0 ? Math.min(activeDayIndex, fields.length - 1) : 0;
  const invalidDayIds =
    submitCount > 0
      ? fields.flatMap((_, index) => (errors.program?.[index] ? [index] : []))
      : [];

  const addDay = () => {
    const lastDate = getValues('program').at(-1)?.date;
    const nextDate = lastDate ? getNextDayDate(lastDate) : '';
    let date = nextDate || startDate;

    if (startDate && date < startDate) {
      date = startDate;
    }
    if (endDate && date > endDate) {
      date = endDate;
    }

    append({ ...EMPTY_DAY, date, tracks: [], cityInfo: null });
    setActiveDayIndex(fields.length);
    window.setTimeout(() => {
      void trigger();
    }, 0);
  };

  const removeDay = (index: number) => {
    if (
      !window.confirm(
        'Удалить день? Все данные этого дня будут удалены после сохранения.'
      )
    ) {
      return;
    }

    remove(index);
    clearErrors('program');
    setSaveError(null);
    setActiveDayIndex(Math.max(0, Math.min(index, fields.length - 2)));
    window.setTimeout(() => {
      void trigger();
    }, 0);
  };

  const moveDay = (from: number, to: number) => {
    move(from, to);
    setActiveDayIndex(to);
  };

  const onSubmit = handleSubmit(
    async ({ program }) => {
      try {
        const programDays = Array.isArray(program) ? program : [];
        const invalidOvernightDayIndex = programDays.findIndex((day) =>
          (day.overnight?.options ?? []).some(
            (option) => !option.locationData?.city || !option.locationData.point
          )
        );

        if (invalidOvernightDayIndex >= 0) {
          const message = `День ${invalidOvernightDayIndex + 1}: выберите точку ночёвки на карте.`;

          setActiveDayIndex(invalidOvernightDayIndex);
          setSaveError(message);
          toast.error(message);
          return;
        }

        setSaveError(null);
        setIsBusy(true);

        try {
          const response = await updateCampProgram({
            urlSlug,
            program: programDays,
          });

          if (!response.ok || !response.data) {
            const message =
              response.message || 'Не удалось сохранить программу.';
            const uploadError = getProgramImageUploadError(message);

            if (uploadError) {
              setSaveError(uploadError.message);
              setError(uploadError.path, {
                type: 'server',
                message: uploadError.fieldMessage,
              });
              setActiveDayIndex(uploadError.dayIndex);
              toast.error(uploadError.message);

              window.setTimeout(() => {
                const element = document.getElementById(uploadError.anchorId);

                if (element) {
                  element.closest('details')?.setAttribute('open', '');
                  element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }, 0);

              return;
            }

            setSaveError(message);
            const dayNumber = /день\s+(\d+)/i.exec(message)?.[1];
            const dayIndex = dayNumber ? Number(dayNumber) - 1 : -1;

            if (dayIndex >= 0 && dayIndex < programDays.length) {
              setActiveDayIndex(dayIndex);
            }

            toast.error(message);
            return;
          }

          setSaveError(null);
          reset({ program: response.data });
          clearDraft();
          toast.success(response.message);
          router.refresh();
        } finally {
          setIsBusy(false);
        }
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Не удалось сохранить программу.';

        setSaveError(message);
        toast.error(message);
      }
    },
    (formErrors: FieldErrors<FormValues>) => {
      const dayErrors = formErrors.program;

      if (Array.isArray(dayErrors)) {
        const firstErrorIndex = dayErrors.findIndex(Boolean);

        if (firstErrorIndex >= 0) {
          setActiveDayIndex(firstErrorIndex);
        }
      }

      const message =
        getFirstErrorMessage(formErrors) ??
        'Не удалось сохранить программу: проверьте заполнение формы.';

      setSaveError(message);
      toast.error(message);

      const errorPath = getFirstErrorPath(formErrors);

      if (errorPath) {
        const fieldName = errorPath.join('.');

        window.setTimeout(() => {
          let field: HTMLElement | null =
            document.getElementsByName(fieldName)[0] ?? null;

          if (!field) {
            const cityNameMatch =
              /^program\.(\d+)\.cityInfo\.name$/.exec(fieldName);

            if (cityNameMatch) {
              field = document.getElementById(
                `city-${cityNameMatch[1]}-0-name`
              );
            }
          }

          if (field) {
            field.closest('details')?.setAttribute('open', '');
            field.focus({ preventScroll: true });
            field.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 0);
      }
    }
  );

  return (
    <FormProvider {...methods}>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <div className={styles.header}>
          <h2 className={styles.title}>Программа по дням</h2>
          <span className={styles.count}>Дней: {fields.length}</span>
        </div>

        <p className={styles.help}>
          Каждый день открывается в отдельной вкладке. Порядок вкладок определяет
          номера дней. Города, ночёвки и правовые данные уже существующих дней
          сохраняются. В каждом дне можно добавить несколько заездов и загрузить
          для них GPX-файлы.
        </p>

        {saveError && (
          <p className={styles.formError} role="alert">
            {saveError}
          </p>
        )}

        {fields.length === 0 ? (
          <p className={styles.empty}>Программа пока не заполнена.</p>
        ) : (
          <TabLabels
            activeIdBtn={activeIndex}
            setActiveIdBtn={setActiveDayIndex}
            buttons={fields.map((_, index) => ({
              id: index,
              name: String(index),
              translation: `День ${index + 1}`,
            }))}
            ariaLabel="Дни программы"
            idPrefix="camp-day"
            invalidIds={invalidDayIds}
          >
            {fields.map((field, index) => (
              <ProgramDayEditor
                key={field.id}
                dayIndex={index}
                totalDays={fields.length}
                urlSlug={urlSlug}
                startDate={startDate}
                endDate={endDate}
                isActive={index === activeIndex}
                onMoveUp={() => moveDay(index, index - 1)}
                onMoveDown={() => moveDay(index, index + 1)}
                onRemove={() => removeDay(index)}
              />
            ))}
          </TabLabels>
        )}

        {errors.program?.root?.message && (
          <span className={styles.error}>{errors.program.root.message}</span>
        )}

        <div className={styles.actions}>
          <AddRemoveSquareButtonGroup label="Добавить день">
            <AddRemoveSquareButton
              action="add"
              alt="Добавить день"
              actionFunction={addDay}
            />
          </AddRemoveSquareButtonGroup>
          <button type="submit" className={styles.submit} disabled={isBusy}>
            {isBusy ? 'Сохранение...' : 'Сохранить программу'}
          </button>
        </div>
      </form>
    </FormProvider>
  );
}
