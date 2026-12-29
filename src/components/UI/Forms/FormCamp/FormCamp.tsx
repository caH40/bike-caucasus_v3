'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from '@/components/RouteLoading/NavigationLink';
import { useRouter } from 'next/navigation';
import { Controller, useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { toast } from 'sonner';

import { createCamp, updateCamp } from '@/actions/camps';
import CampGalleryEditor from '@/components/CampGalleryEditor/CampGalleryEditor';
import BlockUploadImage from '@/components/UI/BlockUploadImage/BlockUploadImage';
import BoxInput from '@/components/UI/BoxInput/BoxInput';
import BoxSelectNew from '@/components/UI/BoxSelect/BoxSelectNew';
import BoxTextarea from '@/components/UI/BoxTextarea/BoxTextarea';
import CheckboxRounded from '@/components/UI/CheckboxRounded/CheckboxRounded';
import CityAutocomplete from '@/components/UI/CityAutocomplete/CityAutocomplete';
import LocationMapPicker from '@/components/UI/LocationMapPicker/LocationMapPicker';
import TabLabels from '@/components/UI/TabLabels/TabLabels';
import {
  CAMP_COMMERCIAL_LABELS,
  CAMP_PLACE_PRECISION_LABELS,
  CAMP_PLACE_PRECISION_VALUES,
  CAMP_STATUS_LABELS,
  CAMP_STATUS_VALUES,
} from '@/constants/camps';
import { lcSuffixCampModeration } from '@/constants/local-storage';
import { bikeTypes, defaultTrailMapCenter, difficultyLevel } from '@/constants/trail';
import { useFileUpload } from '@/hooks/useFileUpload';
import { useFormDraft } from '@/hooks/useFormDraft';
import { clearCampEditDrafts } from '@/libs/utils/camp-drafts';
import type { TCampFormValues, TCampGalleryItemForm, TDtoCampForEdit } from '@/types/camp-form';
import type { TCityData } from '@/types/city';
import type { TGeoPoint, TTrailLocationData } from '@/types/trail-location';
import styles from './FormCamp.module.css';

type Props = {
  mode: 'create' | 'edit';
  initialValues?: TDtoCampForEdit;
};

type TCampFormTab = 'main' | 'registration' | 'publication';

const CAMP_FORM_TABS: Array<{ key: TCampFormTab; label: string; shortLabel: string }> = [
  { key: 'main', label: 'Основное', shortLabel: 'Основное' },
  { key: 'registration', label: 'Регистрация и стоимость', shortLabel: 'Условия' },
  { key: 'publication', label: 'Публикация и галерея', shortLabel: 'Публикация' },
];

const EMPTY_CAMP_FORM: TCampFormValues = {
  name: '',
  shortDescription: '',
  description: '',
  status: 'draft',
  isCommercial: false,
  startDate: '',
  endDate: '',
  registrationDeadline: '',
  registrationEnabled: true,
  requiresApproval: false,
  minParticipants: '',
  maxParticipants: '',
  price: '0',
  prepayment: '0',
  priceIncludes: '',
  priceExcludes: '',
  location: '',
  locationData: null,
  locationPrecision: 'city',
  meetingPlace: '',
  meetingPlaceData: null,
  meetingPlacePrecision: 'city',
  bikeType: 'road',
  difficultyLevel: difficultyLevel[0]?.translation ?? 'Лёгкий',
  posterUrl: '',
  posterTicket: '',
  gallery: [],
  tags: '',
};

const CAMP_STATUS_OPTIONS = CAMP_STATUS_VALUES.map((value, index) => ({
  id: index + 1,
  name: value,
  translation: CAMP_STATUS_LABELS[value],
}));

const CAMP_COMMERCIAL_OPTIONS = [
  { id: 1, name: 'false', translation: CAMP_COMMERCIAL_LABELS.nonCommercial },
  { id: 2, name: 'true', translation: CAMP_COMMERCIAL_LABELS.commercial },
];

const CAMP_BIKE_TYPE_OPTIONS = bikeTypes.map((value, index) => ({
  id: index + 1,
  name: value.name,
  translation: value.translation,
}));

const CAMP_DIFFICULTY_OPTIONS = difficultyLevel.map((value, index) => ({
  id: index + 1,
  name: value.translation,
  translation: value.translation,
}));

const CAMP_PLACE_PRECISION_OPTIONS = CAMP_PLACE_PRECISION_VALUES.map(
  (value, index) => ({
    id: index + 1,
    name: value,
    translation: CAMP_PLACE_PRECISION_LABELS[value],
  })
);

const CAMP_FIELD_TABS: Record<keyof TCampFormValues, TCampFormTab> = {
  name: 'main',
  shortDescription: 'main',
  description: 'main',
  status: 'main',
  isCommercial: 'registration',
  startDate: 'main',
  endDate: 'main',
  registrationDeadline: 'registration',
  registrationEnabled: 'registration',
  requiresApproval: 'registration',
  minParticipants: 'registration',
  maxParticipants: 'registration',
  price: 'registration',
  prepayment: 'registration',
  priceIncludes: 'registration',
  priceExcludes: 'registration',
  location: 'main',
  locationData: 'main',
  locationPrecision: 'main',
  meetingPlace: 'registration',
  meetingPlaceData: 'registration',
  meetingPlacePrecision: 'registration',
  bikeType: 'registration',
  difficultyLevel: 'registration',
  posterUrl: 'publication',
  posterTicket: 'publication',
  gallery: 'publication',
  tags: 'publication',
};

function getCampFormDefaults(initialValues?: TDtoCampForEdit): TCampFormValues {
  if (!initialValues) {
    return EMPTY_CAMP_FORM;
  }

  return {
    name: initialValues.name,
    shortDescription: initialValues.shortDescription,
    description: initialValues.description,
    status: initialValues.status,
    isCommercial: initialValues.isCommercial,
    startDate: initialValues.startDate,
    endDate: initialValues.endDate,
    registrationDeadline: initialValues.registrationDeadline,
    registrationEnabled: initialValues.registrationEnabled,
    requiresApproval: initialValues.requiresApproval,
    minParticipants: initialValues.minParticipants,
    maxParticipants: initialValues.maxParticipants,
    price: initialValues.price,
    prepayment: initialValues.prepayment,
    priceIncludes: initialValues.priceIncludes,
    priceExcludes: initialValues.priceExcludes,
    location: initialValues.location,
    locationData: initialValues.locationData ?? null,
    locationPrecision: initialValues.locationPrecision,
    meetingPlace: initialValues.meetingPlace,
    meetingPlaceData: initialValues.meetingPlaceData ?? null,
    meetingPlacePrecision: initialValues.meetingPlacePrecision,
    bikeType: initialValues.bikeType,
    difficultyLevel: initialValues.difficultyLevel,
    posterUrl: initialValues.posterUrl,
    posterTicket: initialValues.posterTicket,
    gallery: initialValues.gallery,
    tags: initialValues.tags,
  };
}

function stripUploadTicketsFromCampDraft(values: TCampFormValues): TCampFormValues {
  return {
    ...values,
    posterTicket: '',
    gallery: Array.isArray(values.gallery)
      ? values.gallery
          .filter((item) => Boolean(item.url) || !item.ticket)
          .map((item) => ({ ...item, ticket: '' }))
      : [],
  };
}

/**
 * Форма создания и редактирования сбора.
 */
export default function FormCamp({ mode, initialValues }: Props) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<TCampFormTab>('main');
  const methods = useForm<TCampFormValues>({
    defaultValues: getCampFormDefaults(initialValues),
    mode: 'all',
  });
  const {
    register,
    control,
    getValues,
    setValue,
    reset,
    trigger,
    handleSubmit,
    formState: { errors },
  } = methods;
  const draftKey = `${lcSuffixCampModeration}${
    mode === 'create' ? 'create' : `edit-${initialValues?.urlSlug ?? 'unknown'}`
  }-main`;
  const { clearDraft } = useFormDraft({
    key: draftKey,
    form: methods,
    sanitize: stripUploadTicketsFromCampDraft,
  });
  const isCommercial = useWatch({ control, name: 'isCommercial' });
  const posterUrl = useWatch({ control, name: 'posterUrl' }) ?? '';
  const posterTicket = useWatch({ control, name: 'posterTicket' }) ?? '';
  const galleryValue = useWatch({ control, name: 'gallery' });
  const gallery: TCampGalleryItemForm[] = Array.isArray(galleryValue) ? galleryValue : [];
  const currentLocationData =
    (useWatch({ control, name: 'locationData' }) as TTrailLocationData | null | undefined) ??
    null;
  const currentMeetingPlaceData =
    (useWatch({ control, name: 'meetingPlaceData' }) as
      | TTrailLocationData
      | null
      | undefined) ?? null;
  const [isMapPickerOpen, setIsMapPickerOpen] = useState(false);
  const [isMeetingPlaceMapPickerOpen, setIsMeetingPlaceMapPickerOpen] =
    useState(false);
  const { uploadFile: uploadPoster, isUploadingFiles: isUploadingPoster } = useFileUpload({
    uploadKind: 'image',
    entity: 'camp',
    mode,
    scopeId: initialValues?.urlSlug,
  });
  const closeMapPicker = useCallback(() => setIsMapPickerOpen(false), []);
  const closeMeetingPlaceMapPicker = useCallback(
    () => setIsMeetingPlaceMapPickerOpen(false),
    []
  );

  const updateLocationData = (city: TCityData | null) => {
    const previous = getValues('locationData') ?? null;

    if (city) {
      const cityChanged = previous?.city?.uri !== city.uri;
      setValue(
        'locationData',
        {
          ...(previous ?? {}),
          city,
          ...(cityChanged ? { point: null } : {}),
        },
        { shouldDirty: true }
      );
      return;
    }

    setValue('locationData', null, { shouldDirty: true });
  };

  const handleMapPointSelect = (point: TGeoPoint, city: TCityData) => {
    setValue('locationData', { city, point }, { shouldDirty: true, shouldValidate: true });
    setValue('location', city.locality, { shouldDirty: true, shouldValidate: true });
    setIsMapPickerOpen(false);
  };

  const handleMeetingPlaceMapPointSelect = (point: TGeoPoint, city: TCityData) => {
    setValue('meetingPlaceData', { city, point }, { shouldDirty: true, shouldValidate: true });
    setValue('meetingPlace', city.locality, { shouldDirty: true, shouldValidate: true });
    void trigger('meetingPlace');
    setIsMeetingPlaceMapPickerOpen(false);
  };

  const mapPickerPoint = currentLocationData?.point ?? null;
  const mapPickerCity = currentLocationData?.city ?? null;
  const mapPickerCenter: TGeoPoint =
    mapPickerPoint ??
    (mapPickerCity ? { lat: mapPickerCity.lat, lon: mapPickerCity.lon } : null) ??
    defaultTrailMapCenter;
  const mapPickerZoom = mapPickerPoint ? 13 : mapPickerCity ? 12 : 8;
  const meetingPlaceMapPickerPoint = currentMeetingPlaceData?.point ?? null;
  const meetingPlaceMapPickerCity = currentMeetingPlaceData?.city ?? null;
  const meetingPlaceMapPickerCenter: TGeoPoint =
    meetingPlaceMapPickerPoint ??
    (meetingPlaceMapPickerCity
      ? { lat: meetingPlaceMapPickerCity.lat, lon: meetingPlaceMapPickerCity.lon }
      : null) ??
    defaultTrailMapCenter;
  const meetingPlaceMapPickerZoom = meetingPlaceMapPickerPoint
    ? 13
    : meetingPlaceMapPickerCity
      ? 12
      : 8;

  useEffect(() => {
    void trigger();
  }, [trigger]);

  const handleInvalidSubmit = (formErrors: FieldErrors<TCampFormValues>) => {
    const firstField = Object.keys(formErrors)[0] as keyof TCampFormValues | undefined;
    const tab = firstField ? CAMP_FIELD_TABS[firstField] : undefined;

    if (tab) {
      setActiveTab(tab);
    }
  };

  const onSubmit = handleSubmit(async (data) => {
    if (isUploadingPoster) {
      toast.error('Дождитесь завершения загрузки изображений.');
      return;
    }

    setIsBusy(true);

    try {
      if (mode === 'create') {
        const response = await createCamp(data);

        if (!response.ok || !response.data) {
          toast.error(response.message);
          return;
        }

        clearDraft();
        clearCampEditDrafts(response.data.urlSlug);
        toast.success(response.message);
        router.push(`/moderation/camps/edit/${response.data.urlSlug}`);
        router.refresh();
        return;
      }

      if (!initialValues) {
        toast.error('Не переданы данные редактируемого сбора.');
        return;
      }

      const response = await updateCamp({
        urlSlug: initialValues.urlSlug,
        data,
      });

      if (!response.ok) {
        toast.error(response.message);
        return;
      }

      if (response.data) {
        reset(getCampFormDefaults(response.data));
      } else {
        setValue('posterTicket', '', { shouldDirty: false });
      }
      clearDraft();
      toast.success(response.message);
      router.refresh();
    } finally {
      setIsBusy(false);
    }
  }, handleInvalidSubmit);

  const activeTabIndex = Math.max(
    0,
    CAMP_FORM_TABS.findIndex((tab) => tab.key === activeTab)
  );
  const tabButtons = CAMP_FORM_TABS.map((tab, index) => ({
    id: index,
    name: tab.key,
    translation: tab.label,
    shortTranslation: tab.shortLabel,
  }));

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <TabLabels
        activeIdBtn={activeTabIndex}
        setActiveIdBtn={(nextId) => {
          const nextIndex =
            typeof nextId === 'function' ? nextId(activeTabIndex) : nextId;
          const nextTab = CAMP_FORM_TABS[nextIndex];

          if (nextTab) {
            setActiveTab(nextTab.key);
          }
        }}
        buttons={tabButtons}
        ariaLabel="Разделы формы сбора"
        idPrefix="camp-form"
      >

      <div
        className={styles.panel}
        id="camp-form-panel-main"
        role="tabpanel"
        aria-labelledby="camp-form-tab-main"
        hidden={activeTab !== 'main'}
      >
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Основные сведения</h2>
          <div className={`${styles.fields} ${styles.fieldsWide}`}>
            <BoxInput
              id="camp-name"
              label="Название сбора"
              type="text"
              autoComplete="off"
              register={register('name', { required: 'Укажите название сбора.' })}
              validationText={errors.name?.message ?? ''}
            />

            <BoxSelectNew
              id="camp-status"
              label="Статус"
              options={CAMP_STATUS_OPTIONS}
              register={register('status')}
              validationText={errors.status?.message}
              defaultValue={initialValues?.status ?? 'draft'}
              showEmptyOption={false}
            />

            <div className={styles.fieldFull}>
              <BoxTextarea
                id="camp-short-description"
                label="Краткое описание"
                type="text"
                autoComplete="off"
                register={register('shortDescription', {
                  required: 'Укажите краткое описание сбора.',
                })}
                validationText={errors.shortDescription?.message ?? ''}
              />
            </div>

            <div className={styles.fieldFull}>
              <BoxTextarea
                id="camp-description"
                label="Описание сбора"
                type="text"
                autoComplete="off"
                minRows={4}
                register={register('description', {
                  required: 'Укажите описание сбора.',
                })}
                validationText={errors.description?.message ?? ''}
              />
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Даты сбора</h2>
          <div className={`${styles.fields} ${styles.fieldsWide}`}>
            <BoxInput
              id="camp-start-date"
              label="Дата начала"
              type="date"
              autoComplete="off"
              register={register('startDate', {
                required: 'Укажите дату начала.',
              })}
              validationText={errors.startDate?.message ?? ''}
            />

            <BoxInput
              id="camp-end-date"
              label="Дата окончания"
              type="date"
              autoComplete="off"
              register={register('endDate', {
                required: 'Укажите дату окончания.',
              })}
              validationText={errors.endDate?.message ?? ''}
            />
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Локация</h2>
          <div className={styles.fields}>
            <Controller
              control={control}
              name="location"
              rules={{
                validate: () => {
                  const locationData = getValues('locationData');

                  if (!locationData?.city) {
                    return 'Выберите локацию.';
                  }
                  if (getValues('locationPrecision') === 'point' && !locationData.point) {
                    return 'Укажите точку локации на карте.';
                  }

                  return true;
                },
              }}
              render={({ field, fieldState }) => (
                <CityAutocomplete
                  id="camp-location"
                  label="Локация"
                  value={field.value}
                  cityData={currentLocationData?.city ?? null}
                  onChange={(value, city) => {
                    updateLocationData(city);
                    field.onChange(value);
                    void trigger('location');
                  }}
                  onBlur={field.onBlur}
                  onMapClick={() => setIsMapPickerOpen(true)}
                  mapButtonLabel="Выбрать локацию на карте"
                  placeholder="Город или населённый пункт"
                  loading={isBusy}
                  validationText={fieldState.error?.message ?? ''}
                />
              )}
            />

            <BoxSelectNew
              id="camp-location-precision"
              label="Точность локации"
              options={CAMP_PLACE_PRECISION_OPTIONS}
              register={register('locationPrecision')}
              validationText={errors.locationPrecision?.message}
              showEmptyOption={false}
            />
          </div>
        </section>
      </div>

      <div
        className={styles.panel}
        id="camp-form-panel-registration"
        role="tabpanel"
        aria-labelledby="camp-form-tab-registration"
        hidden={activeTab !== 'registration'}
      >
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Даты и регистрация</h2>
          <div className={`${styles.fields} ${styles.fieldsWide}`}>
            <BoxInput
              id="camp-registration-deadline"
              label="Дедлайн регистрации"
              type="date"
              autoComplete="off"
              register={register('registrationDeadline')}
              validationText={errors.registrationDeadline?.message ?? ''}
            />

            <BoxInput
              id="camp-min-participants"
              label="Минимум участников"
              type="number"
              autoComplete="off"
              min={1}
              step={1}
              register={register('minParticipants')}
              validationText={errors.minParticipants?.message ?? ''}
            />

            <BoxInput
              id="camp-max-participants"
              label="Максимум участников"
              type="number"
              autoComplete="off"
              min={1}
              step={1}
              register={register('maxParticipants')}
              validationText={errors.maxParticipants?.message ?? ''}
            />
          </div>

          <div className={styles.checkboxRow}>
            <Controller
              control={control}
              name="registrationEnabled"
              render={({ field }) => (
                <CheckboxRounded
                  id="camp-registration-enabled"
                  label="Регистрация открыта"
                  value={field.value}
                  setValue={field.onChange}
                  functional={false}
                />
              )}
            />
            <Controller
              control={control}
              name="requiresApproval"
              render={({ field }) => (
                <CheckboxRounded
                  id="camp-requires-approval"
                  label="Требуется подтверждение организатора"
                  value={field.value}
                  setValue={field.onChange}
                  functional={false}
                />
              )}
            />
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Стоимость</h2>
          <div className={styles.fields}>
            <BoxSelectNew
              id="camp-is-commercial"
              label="Тип сбора"
              options={CAMP_COMMERCIAL_OPTIONS}
              register={register('isCommercial', {
                setValueAs: (value) => value === 'true' || value === true,
              })}
              validationText={errors.isCommercial?.message}
              showEmptyOption={false}
            />

            <BoxInput
              id="camp-price"
              label="Стоимость, ₽"
              type="number"
              autoComplete="off"
              min={0}
              step={1}
              disabled={!isCommercial}
              register={register('price')}
              validationText={errors.price?.message ?? ''}
            />

            <BoxInput
              id="camp-prepayment"
              label="Предоплата, ₽"
              type="number"
              autoComplete="off"
              min={0}
              step={1}
              disabled={!isCommercial}
              register={register('prepayment')}
              validationText={errors.prepayment?.message ?? ''}
            />

            <div className={styles.fieldFull}>
              <BoxTextarea
                id="camp-price-includes"
                label="В стоимость входит"
                type="text"
                autoComplete="off"
                placeholder="Каждый пункт с новой строки"
                minRows={3}
                disabled={!isCommercial}
                register={register('priceIncludes')}
                validationText={errors.priceIncludes?.message ?? ''}
              />
            </div>

            <div className={styles.fieldFull}>
              <BoxTextarea
                id="camp-price-excludes"
                label="Не входит в стоимость"
                type="text"
                autoComplete="off"
                placeholder="Каждый пункт с новой строки"
                minRows={3}
                register={register('priceExcludes')}
                validationText={errors.priceExcludes?.message ?? ''}
              />
            </div>

            <p className={`${styles.note} ${styles.fieldFull}`}>
              Онлайн-оплата пока не подключена. Регистрация на сбор доступна только при
              стоимости 0 ₽.
            </p>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Формат</h2>
          <div className={styles.fields}>
            <Controller
              control={control}
              name="meetingPlace"
              rules={{
                validate: (value) => {
                  const meetingPlace = (value ?? '').trim();

                  if (!meetingPlace) {
                    return true;
                  }

                  const meetingPlaceData = getValues('meetingPlaceData');

                  if (meetingPlaceData?.city) {
                    if (
                      getValues('meetingPlacePrecision') === 'point' &&
                      !meetingPlaceData.point
                    ) {
                      return 'Укажите точку места встречи на карте.';
                    }

                    return true;
                  }
                  if (
                    initialValues &&
                    meetingPlace === initialValues.meetingPlace.trim() &&
                    !initialValues.meetingPlaceData
                  ) {
                    return true;
                  }

                  return 'Выберите место встречи из списка или укажите точку на карте.';
                },
              }}
              render={({ field, fieldState }) => (
                <CityAutocomplete
                  id="camp-meeting-place"
                  label="Место встречи"
                  value={field.value}
                  cityData={currentMeetingPlaceData?.city ?? null}
                  onChange={(value, city) => {
                    field.onChange(value);

                    if (city) {
                      const previous = getValues('meetingPlaceData') ?? null;
                      const cityChanged = previous?.city?.uri !== city.uri;

                      setValue(
                        'meetingPlaceData',
                        {
                          ...(previous ?? {}),
                          city,
                          ...(cityChanged ? { point: null } : {}),
                        },
                        { shouldDirty: true, shouldValidate: true }
                      );
                    } else {
                      setValue('meetingPlaceData', null, {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }

                    void trigger('meetingPlace');
                  }}
                  onBlur={field.onBlur}
                  onMapClick={() => setIsMeetingPlaceMapPickerOpen(true)}
                  mapButtonLabel="Выбрать место встречи на карте"
                  placeholder="Город или населённый пункт"
                  loading={isBusy}
                  validationText={fieldState.error?.message ?? ''}
                />
              )}
            />

            <BoxSelectNew
              id="camp-meeting-place-precision"
              label="Точность места встречи"
              options={CAMP_PLACE_PRECISION_OPTIONS}
              register={register('meetingPlacePrecision')}
              validationText={errors.meetingPlacePrecision?.message}
              showEmptyOption={false}
            />

            <BoxSelectNew
              id="camp-bike-type"
              label="Тип велосипеда"
              options={CAMP_BIKE_TYPE_OPTIONS}
              register={register('bikeType')}
              validationText={errors.bikeType?.message}
              showEmptyOption={false}
            />

            <BoxSelectNew
              id="camp-difficulty"
              label="Сложность"
              options={CAMP_DIFFICULTY_OPTIONS}
              register={register('difficultyLevel')}
              validationText={errors.difficultyLevel?.message}
              showEmptyOption={false}
            />
          </div>
        </section>
      </div>

      <div
        className={styles.panel}
        id="camp-form-panel-publication"
        role="tabpanel"
        aria-labelledby="camp-form-tab-publication"
        hidden={activeTab !== 'publication'}
      >
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Публикация</h2>
          <input type="hidden" {...register('posterUrl')} />
          <input type="hidden" {...register('posterTicket')} />
          <div className={styles.fields}>
            <div className={styles.fieldFull}>
              <BlockUploadImage
                title="Постер"
                existingUrl={posterUrl || null}
                ticket={posterTicket || null}
                setTicket={(ticket) =>
                  setValue('posterTicket', ticket ?? '', {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
                uploadImage={uploadPoster}
                isLoading={isBusy || isUploadingPoster}
              />
            </div>

            <BoxInput
              id="camp-tags"
              label="Теги"
              type="text"
              autoComplete="off"
              placeholder="Через запятую"
              register={register('tags')}
              validationText={errors.tags?.message ?? ''}
            />
          </div>
        </section>

        <section className={styles.section}>
          <CampGalleryEditor
            items={gallery}
            onChange={(items) =>
              setValue('gallery', items, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
            uploadImage={uploadPoster}
            isLoading={isBusy || isUploadingPoster}
        />
      </section>
      </div>
      </TabLabels>

      <div className={styles.actions}>
        <button type="submit" className={styles.submit} disabled={isBusy}>
          {isBusy
            ? 'Сохранение...'
            : mode === 'create'
              ? 'Создать сбор'
              : 'Сохранить изменения'}
        </button>
        <Link href="/moderation/camps" className={styles.cancelLink}>
          К списку сборов
        </Link>
      </div>

      {isMapPickerOpen && (
        <LocationMapPicker
          title="Локация сбора"
          center={mapPickerCenter}
          zoom={mapPickerZoom}
          initialPoint={mapPickerPoint}
          initialCity={mapPickerCity}
          onClose={closeMapPicker}
          onSelect={handleMapPointSelect}
        />
      )}

      {isMeetingPlaceMapPickerOpen && (
        <LocationMapPicker
          title="Место встречи"
          center={meetingPlaceMapPickerCenter}
          zoom={meetingPlaceMapPickerZoom}
          initialPoint={meetingPlaceMapPickerPoint}
          initialCity={meetingPlaceMapPickerCity}
          onClose={closeMeetingPlaceMapPicker}
          onSelect={handleMeetingPlaceMapPointSelect}
        />
      )}
    </form>
  );
}
