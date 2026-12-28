'use client';

import { useState } from 'react';
import Link from '@/components/RouteLoading/NavigationLink';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { createCamp, updateCamp } from '@/actions/camps';
import {
  CAMP_COMMERCIAL_LABELS,
  CAMP_STATUS_LABELS,
  CAMP_STATUS_VALUES,
} from '@/constants/camps';
import { lcSuffixCampModeration } from '@/constants/local-storage';
import { bikeTypes, difficultyLevel } from '@/constants/trail';
import { useFormDraft } from '@/hooks/useFormDraft';
import type { TCampFormValues, TDtoCampForEdit } from '@/types/camp-form';
import styles from './FormCamp.module.css';

type Props = {
  mode: 'create' | 'edit';
  initialValues?: TDtoCampForEdit;
};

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
  meetingPlace: '',
  bikeType: 'road',
  difficultyLevel: difficultyLevel[0]?.translation ?? 'Лёгкий',
  posterUrl: '',
  gallery: '',
  tags: '',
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
    meetingPlace: initialValues.meetingPlace,
    bikeType: initialValues.bikeType,
    difficultyLevel: initialValues.difficultyLevel,
    posterUrl: initialValues.posterUrl,
    gallery: initialValues.gallery,
    tags: initialValues.tags,
  };
}

/**
 * Форма создания и редактирования сбора.
 */
export default function FormCamp({ mode, initialValues }: Props) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const methods = useForm<TCampFormValues>({
    defaultValues: getCampFormDefaults(initialValues),
    mode: 'all',
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = methods;
  const draftKey = `${lcSuffixCampModeration}${
    mode === 'create' ? 'create' : `edit-${initialValues?.urlSlug ?? 'unknown'}`
  }-main`;
  const { clearDraft } = useFormDraft({ key: draftKey, form: methods });

  const onSubmit = handleSubmit(async (data) => {
    setIsBusy(true);

    try {
      if (mode === 'create') {
        const response = await createCamp(data);

        if (!response.ok || !response.data) {
          toast.error(response.message);
          return;
        }

        clearDraft();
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

      clearDraft();
      toast.success(response.message);
      router.refresh();
    } finally {
      setIsBusy(false);
    }
  });

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Основные сведения</h2>
        <div className={styles.fields}>
          <div className={styles.field}>
            <label htmlFor="camp-name">Название сбора</label>
            <input
              id="camp-name"
              type="text"
              {...register('name', { required: 'Укажите название сбора.' })}
            />
            {errors.name?.message && (
              <span className={styles.error}>{errors.name.message}</span>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="camp-status">Статус</label>
            <select id="camp-status" {...register('status')}>
              {CAMP_STATUS_VALUES.map((status) => (
                <option key={status} value={status}>
                  {CAMP_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label htmlFor="camp-short-description">Краткое описание</label>
            <textarea
              id="camp-short-description"
              rows={2}
              {...register('shortDescription', {
                required: 'Укажите краткое описание сбора.',
              })}
            />
            {errors.shortDescription?.message && (
              <span className={styles.error}>{errors.shortDescription.message}</span>
            )}
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label htmlFor="camp-description">Описание сбора</label>
            <textarea
              id="camp-description"
              rows={6}
              {...register('description', {
                required: 'Укажите описание сбора.',
              })}
            />
            {errors.description?.message && (
              <span className={styles.error}>{errors.description.message}</span>
            )}
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Даты и регистрация</h2>
        <div className={styles.fields}>
          <div className={styles.field}>
            <label htmlFor="camp-start-date">Дата начала</label>
            <input
              id="camp-start-date"
              type="date"
              {...register('startDate', { required: 'Укажите дату начала.' })}
            />
            {errors.startDate?.message && (
              <span className={styles.error}>{errors.startDate.message}</span>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="camp-end-date">Дата окончания</label>
            <input
              id="camp-end-date"
              type="date"
              {...register('endDate', { required: 'Укажите дату окончания.' })}
            />
            {errors.endDate?.message && (
              <span className={styles.error}>{errors.endDate.message}</span>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="camp-registration-deadline">Дедлайн регистрации</label>
            <input
              id="camp-registration-deadline"
              type="date"
              {...register('registrationDeadline')}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="camp-min-participants">Минимум участников</label>
            <input
              id="camp-min-participants"
              type="number"
              min={1}
              {...register('minParticipants')}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="camp-max-participants">Максимум участников</label>
            <input
              id="camp-max-participants"
              type="number"
              min={1}
              {...register('maxParticipants')}
            />
          </div>

          <div className={styles.checkboxField}>
            <label>
              <input type="checkbox" {...register('registrationEnabled')} />
              <span>Регистрация открыта</span>
            </label>
            <label>
              <input type="checkbox" {...register('requiresApproval')} />
              <span>Требуется подтверждение организатора</span>
            </label>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Стоимость</h2>
        <div className={styles.fields}>
          <div className={styles.field}>
            <label htmlFor="camp-price">Стоимость, ₽</label>
            <input id="camp-price" type="number" min={0} {...register('price')} />
          </div>

          <div className={styles.field}>
            <label htmlFor="camp-prepayment">Предоплата, ₽</label>
            <input
              id="camp-prepayment"
              type="number"
              min={0}
              {...register('prepayment')}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="camp-is-commercial">Тип сбора</label>
            <select
              id="camp-is-commercial"
              {...register('isCommercial', {
                setValueAs: (value) => value === 'true' || value === true,
              })}
            >
              <option value="false">{CAMP_COMMERCIAL_LABELS.nonCommercial}</option>
              <option value="true">{CAMP_COMMERCIAL_LABELS.commercial}</option>
            </select>
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label htmlFor="camp-price-includes">В стоимость входит</label>
            <textarea
              id="camp-price-includes"
              rows={4}
              placeholder="Каждый пункт с новой строки"
              {...register('priceIncludes')}
            />
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label htmlFor="camp-price-excludes">Не входит в стоимость</label>
            <textarea
              id="camp-price-excludes"
              rows={4}
              placeholder="Каждый пункт с новой строки"
              {...register('priceExcludes')}
            />
          </div>

          <p className={`${styles.note} ${styles.fieldFull}`}>
            Онлайн-оплата пока не подключена. Регистрация на сбор доступна только
            при стоимости 0 ₽.
          </p>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Локация и формат</h2>
        <div className={styles.fields}>
          <div className={styles.field}>
            <label htmlFor="camp-location">Локация</label>
            <input id="camp-location" type="text" {...register('location')} />
          </div>

          <div className={styles.field}>
            <label htmlFor="camp-meeting-place">Место встречи</label>
            <input id="camp-meeting-place" type="text" {...register('meetingPlace')} />
          </div>

          <div className={styles.field}>
            <label htmlFor="camp-bike-type">Тип велосипеда</label>
            <select id="camp-bike-type" {...register('bikeType')}>
              {bikeTypes.map((bikeType) => (
                <option key={bikeType.name} value={bikeType.name}>
                  {bikeType.translation}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="camp-difficulty">Сложность</label>
            <select id="camp-difficulty" {...register('difficultyLevel')}>
              {difficultyLevel.map((level) => (
                <option key={level.name} value={level.translation}>
                  {level.translation}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Публикация</h2>
        <div className={styles.fields}>
          <div className={styles.field}>
            <label htmlFor="camp-poster">Ссылка на постер</label>
            <input id="camp-poster" type="url" {...register('posterUrl')} />
          </div>

          <div className={styles.field}>
            <label htmlFor="camp-tags">Теги</label>
            <input
              id="camp-tags"
              type="text"
              placeholder="Через запятую"
              {...register('tags')}
            />
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label htmlFor="camp-gallery">Галерея</label>
            <textarea
              id="camp-gallery"
              rows={4}
              placeholder="Ссылки на изображения, каждая с новой строки"
              {...register('gallery')}
            />
          </div>
        </div>
      </section>

      <div className={styles.actions}>
        <button type="submit" className={styles.submit} disabled={isBusy}>
          {isBusy ? 'Сохранение...' : mode === 'create' ? 'Создать сбор' : 'Сохранить изменения'}
        </button>
        <Link href="/moderation/camps" className={styles.cancelLink}>
          К списку сборов
        </Link>
      </div>
    </form>
  );
}
