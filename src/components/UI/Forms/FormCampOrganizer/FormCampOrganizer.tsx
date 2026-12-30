'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, SubmitHandler, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import BlockUploadImage from '@/components/UI/BlockUploadImage/BlockUploadImage';
import BoxInput from '@/components/UI/BoxInput/BoxInput';
import BoxTextarea from '@/components/UI/BoxTextarea/BoxTextarea';
import CityAutocomplete from '@/components/UI/CityAutocomplete/CityAutocomplete';
import Link from '@/components/RouteLoading/NavigationLink';
import { useFileUpload } from '@/hooks/useFileUpload';
import { serializationCampOrganizer } from '@/libs/utils/serialization/camp-organizer';
import { content } from '@/libs/utils/text';
import { optionsRegisterEmail } from '@/libs/utils/validatorService';
import type { TDtoCampOrganizer } from '@/types/dto.types';
import type {
  ServerResponse,
  TFormCampOrganizerCreate,
} from '@/types/index.interface';
import type { TCityData } from '@/types/city';
import styles from '../FormCamp/FormCamp.module.css';

type Props = {
  fetchOrganizerCreated?: (formData: FormData) => Promise<ServerResponse<null>>;
  fetchOrganizerEdited?: ({
    dataSerialized,
    organizerId,
  }: {
    dataSerialized: FormData;
    organizerId: string;
  }) => Promise<ServerResponse<null>>;
  organizerForEdit?: TDtoCampOrganizer;
};

function getDefaults(
  organizer?: TDtoCampOrganizer
): TFormCampOrganizerCreate {
  return {
    name: organizer?.name ?? '',
    description: organizer?.description ?? '',
    contactInfo: {
      email: organizer?.contactInfo.email ?? '',
      phone: organizer?.contactInfo.phone ?? '',
      website: organizer?.contactInfo.website ?? '',
      socialMedia: {
        vk: organizer?.contactInfo.socialMedia?.vk ?? '',
        telegram: organizer?.contactInfo.socialMedia?.telegram ?? '',
        telegramGroup: organizer?.contactInfo.socialMedia?.telegramGroup ?? '',
      },
    },
    address: {
      city: organizer?.address?.city ?? '',
      cityData: organizer?.address?.cityData ?? null,
    },
    posterUrl: organizer?.posterUrl ?? '',
    logoUrl: organizer?.logoUrl ?? '',
    posterTicket: null,
    logoTicket: null,
  };
}

/**
 * Форма создания и редактирования Организатора сборов.
 */
export default function FormCampOrganizer({
  fetchOrganizerCreated,
  fetchOrganizerEdited,
  organizerForEdit,
}: Props) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors },
  } = useForm<TFormCampOrganizerCreate>({
    mode: 'all',
    defaultValues: getDefaults(organizerForEdit),
  });
  const { uploadFile: uploadImage, isUploadingFiles } = useFileUpload({
    uploadKind: 'image',
    entity: 'campOrganizer',
    mode: organizerForEdit ? 'edit' : 'create',
    scopeId: organizerForEdit?._id,
  });
  const cityData = useWatch({
    control,
    name: 'address.cityData',
  }) as TCityData | null | undefined;

  const onSubmit: SubmitHandler<TFormCampOrganizerCreate> = async (dataForm) => {
    if (isUploadingFiles) {
      toast.error('Дождитесь завершения загрузки изображений.');
      return;
    }

    const data = {
      ...dataForm,
      name: content.cleanText(dataForm.name),
      description: content.cleanText(dataForm.description),
    };
    const organizerId = organizerForEdit?._id;
    const dataSerialized = serializationCampOrganizer({ dataForm: data, organizerId });
    const messageErr = 'Не передана функция создания или редактирования Организатора сборов.';
    let response: ServerResponse<null> = { data: null, ok: false, message: messageErr };

    setIsBusy(true);

    try {
      if (fetchOrganizerCreated) {
        response = await fetchOrganizerCreated(dataSerialized);
      } else if (fetchOrganizerEdited && organizerId) {
        response = await fetchOrganizerEdited({ dataSerialized, organizerId });
      } else {
        toast.error(messageErr);
        return;
      }
    } finally {
      setIsBusy(false);
    }

    if (response.ok) {
      toast.success(response.message);
      if (!organizerForEdit) {
        reset(getDefaults());
      }
      router.refresh();
    } else {
      toast.error(response.message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className={styles.form}>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Основное</h2>
        <div className={styles.fields}>
          <BoxInput
            label="Название (должно быть уникальным):*"
            id="camp-organizer-name"
            autoComplete="off"
            type="text"
            register={register('name', {
              required: 'Это обязательное поле для заполнения',
              minLength: { value: 3, message: 'Минимум 3 символа' },
              maxLength: { value: 35, message: 'Максимум 35 символов' },
            })}
            validationText={errors.name?.message ?? ''}
          />
          <div className={styles.fieldFull}>
            <BoxTextarea
              label="Описание:*"
              id="camp-organizer-description"
              autoComplete="off"
              type="text"
              minRows={4}
              register={register('description', {
                required: 'Это обязательное поле для заполнения',
                minLength: { value: 25, message: 'Минимум 25 символов' },
                maxLength: { value: 4000, message: 'Максимум 4000 символов' },
              })}
              validationText={errors.description?.message ?? ''}
            />
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Изображения</h2>
        <div className={styles.fields}>
          <Controller
            name="posterTicket"
            control={control}
            defaultValue={null}
            rules={organizerForEdit ? {} : { required: 'Файл изображения обязателен' }}
            render={({ field }) => (
              <BlockUploadImage
                title="Постер Организатора сборов:*"
                existingUrl={organizerForEdit?.posterUrl ?? null}
                ticket={field.value ?? null}
                setTicket={field.onChange}
                uploadImage={uploadImage}
                isLoading={isBusy || isUploadingFiles}
                validationText={errors.posterTicket?.message ?? ''}
              />
            )}
          />
          <Controller
            name="logoTicket"
            control={control}
            defaultValue={null}
            rules={organizerForEdit ? {} : { required: 'Файл изображения обязателен' }}
            render={({ field }) => (
              <BlockUploadImage
                title="Логотип Организатора сборов, желательно квадратный:*"
                existingUrl={organizerForEdit?.logoUrl ?? null}
                ticket={field.value ?? null}
                setTicket={field.onChange}
                uploadImage={uploadImage}
                isLoading={isBusy || isUploadingFiles}
                isSquare={true}
                validationText={errors.logoTicket?.message ?? ''}
              />
            )}
          />
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Контакты</h2>
        <div className={styles.fields}>
          <BoxInput
            label="Электронная почта:*"
            id="camp-organizer-email"
            autoComplete="email"
            type="email"
            register={register('contactInfo.email', optionsRegisterEmail)}
            validationText={errors.contactInfo?.email?.message ?? ''}
          />
          <BoxInput
            label="Контактный телефон:"
            id="camp-organizer-phone"
            autoComplete="off"
            type="tel"
            register={register('contactInfo.phone', {
              minLength: { value: 10, message: 'Минимум 10 цифр' },
              maxLength: { value: 15, message: 'Максимум 15 цифр' },
              pattern: { value: /^[0-9]+$/, message: 'Только цифры' },
            })}
            validationText={errors.contactInfo?.phone?.message ?? ''}
          />
          <BoxInput
            label="Вебсайт:"
            id="camp-organizer-website"
            autoComplete="off"
            type="text"
            register={register('contactInfo.website', {
              maxLength: { value: 200, message: 'Не больше 200 символов' },
            })}
            validationText={errors.contactInfo?.website?.message ?? ''}
          />
          <BoxInput
            label="Страница в VK:"
            id="camp-organizer-vk"
            autoComplete="off"
            type="text"
            register={register('contactInfo.socialMedia.vk', {
              maxLength: { value: 200, message: 'Не больше 200 символов' },
            })}
            validationText={errors.contactInfo?.socialMedia?.vk?.message ?? ''}
          />
          <BoxInput
            label="Контакт в Telegram:"
            id="camp-organizer-telegram"
            autoComplete="off"
            type="text"
            register={register('contactInfo.socialMedia.telegram', {
              maxLength: { value: 200, message: 'Не больше 200 символов' },
            })}
            validationText={
              errors.contactInfo?.socialMedia?.telegram?.message ?? ''
            }
          />
          <BoxInput
            label="Группа/канал в Telegram:"
            id="camp-organizer-telegram-group"
            autoComplete="off"
            type="text"
            register={register('contactInfo.socialMedia.telegramGroup', {
              maxLength: { value: 200, message: 'Не больше 200 символов' },
            })}
            validationText={
              errors.contactInfo?.socialMedia?.telegramGroup?.message ?? ''
            }
          />
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Адрес</h2>
        <p className={styles.note}>Адрес указывать необязательно.</p>
        <div className={styles.fields}>
          <Controller
            name="address.city"
            control={control}
            render={({ field, fieldState }) => (
              <CityAutocomplete
                id="camp-organizer-city"
                label="Город"
                value={field.value ?? ''}
                cityData={cityData ?? null}
                onChange={(value, nextCityData) => {
                  field.onChange(value);
                  setValue('address.cityData', nextCityData ?? null, {
                    shouldDirty: true,
                    shouldValidate: false,
                  });
                }}
                onBlur={field.onBlur}
                loading={isBusy || isUploadingFiles}
                validationText={fieldState.error?.message ?? ''}
              />
            )}
          />
        </div>
      </section>

      <div className={styles.actions}>
        <button
          type="submit"
          className={styles.submit}
          disabled={isBusy || isUploadingFiles}
        >
          {isBusy ? 'Сохранение...' : organizerForEdit ? 'Сохранить изменения' : 'Создать организатора'}
        </button>
        <Link href="/moderation/camp-organizer" className={styles.cancelLink}>
          К организатору сборов
        </Link>
      </div>
    </form>
  );
}
