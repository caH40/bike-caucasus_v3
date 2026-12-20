'use client';

import { useState } from 'react';
import { Controller, SubmitHandler, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useAppSession } from '@/hooks/useAppSession';

import BoxInput from '../../BoxInput/BoxInput';
import Wrapper from '../../../Wrapper/Wrapper';
import {
  validateBirthday,
  validateFirstName,
  validateLastName,
  validatePatronymic,
} from '@/libs/utils/validatorService';
import BlockUploadLogoProfile from '../../BlockUploadLogoProfile/BlockUploadLogoProfile';
import Button from '../../Button/Button';
import { handlerDateForm } from '@/libs/utils/date';
import BoxTextarea from '../../BoxTextarea/BoxTextarea';
import type { TUserDto } from '@/types/dto.types';
import type { ServerResponse, TFormProfile } from '@/types/index.interface';
import { useLoadingStore } from '@/store/loading';
import { handlerResponse } from '@/libs/utils/response';
import { useImageUpload } from '@/hooks/useImageUpload';
import styles from '../Form.module.css';
import BoxSelectNew from '../../BoxSelect/BoxSelectNew';
import { genderOptions } from '@/constants/other';
import CityAutocomplete from '../../CityAutocomplete/CityAutocomplete';
import type { TCityData } from '@/types/city';

type Props = {
  formData: TUserDto;
  putProfile: (params: FormData) => Promise<ServerResponse<any>>;  
  idUser: number;
};

/**
 * Форма для изменения данных Пользователя в профиле
 */
export default function FormProfile({ formData, putProfile, idUser }: Props) {
  const [loading, setLoading] = useState(false);

  // глобальный спиннер
  const setLoadingStore = useLoadingStore((state) => state.setLoading);

  const [imageFromProvider, setImageFromProvider] = useState<boolean>(
    !!formData.imageFromProvider
  );
  const [cityData, setCityData] = useState<TCityData | null>(formData.cityData ?? null);
  const [savedCity, setSavedCity] = useState({
    city: formData.city ?? '',
    cityData: formData.cityData ?? null,
  });
  const [imageTicket, setImageTicket] = useState<string | null>(null);
  const { uploadImage, isUploadingImages } = useImageUpload({
    entity: 'profile',
    mode: 'edit',
    scopeId: String(idUser),
  });
  // После сохранения профиля обновляем клиентскую сессию (аватар/имя).
  const { refetch } = useAppSession();
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<TFormProfile>({ mode: 'all' });

  const onSubmit: SubmitHandler<TFormProfile> = async (dataForm) => {
    if (isUploadingImages) {
      toast.error('Дождитесь завершения загрузки изображения.');
      return;
    }

    setLoading(true);
    setLoadingStore(true);
    const dataToForm = new FormData();
    if (imageTicket) {
      dataToForm.set('imageTicket', imageTicket);
    }
    dataToForm.set('imageFromProvider', String(imageFromProvider));
    dataToForm.set('id', String(idUser));
    for (const key in dataForm) {
      if (dataForm.hasOwnProperty(key)) {
        if (key === 'cityData') {
          continue;
        }
        dataToForm.set(key, dataForm[key]);
      }
    }
    const selectedCity = (dataForm.cityData ?? null) as TCityData | null;
    if (selectedCity) {
      dataToForm.set('cityData', JSON.stringify(selectedCity));
    }

    const res = await putProfile(dataToForm);
    handlerResponse(res);
    if (res.ok) {
      setImageTicket(null);
      setSavedCity({
        city: dataForm.city ?? '',
        cityData: selectedCity,
      });
    }
    refetch();

    setLoading(false);
    setLoadingStore(false);
  };

  return (
    <Wrapper title="Данные профиля">
      <form onSubmit={handleSubmit(onSubmit)} className={styles.form}>
        <BlockUploadLogoProfile
          ticket={imageTicket}
          setTicket={setImageTicket}
          uploadImage={uploadImage}
          imageFromProvider={imageFromProvider}
          setImageFromProvider={setImageFromProvider}
          formData={formData}
          loading={loading || isUploadingImages}
        />
        <BoxInput
          label="Фамилия:*"
          id="lastName-FormProfile"
          autoComplete="family-name"
          type="text"
          defaultValue={formData.person.lastName}
          loading={loading}
          register={validateLastName(register)}
          validationText={errors.lastName ? errors.lastName.message : ''}
        />
        <BoxInput
          label="Имя:*"
          id="firstName-FormProfile"
          autoComplete="name"
          type="text"
          defaultValue={formData.person.firstName}
          loading={loading}
          register={validateFirstName(register)}
          validationText={errors.firstName ? errors.firstName.message : ''}
        />
        <BoxInput
          label="Отчество:"
          id="patronymic-FormProfile"
          autoComplete="offered"
          type="text"
          defaultValue={formData.person.patronymic}
          loading={loading}
          register={validatePatronymic(register)}
          validationText={errors.patronymic ? errors.patronymic.message : ''}
        />
        <BoxSelectNew
          label="Пол:"
          id="gender-FormProfile"
          options={genderOptions}
          defaultValue={formData.person.gender}
          loading={loading}
          register={register('gender')}
          validationText={errors.gender?.message || ''}
        />
        <BoxInput
          label="Дата рождения:*"
          id="birthday-FormProfile"
          autoComplete="off"
          type="date"
          min="1920-01-01"
          max="2020-01-01"
          defaultValue={handlerDateForm.getFormDate(formData.person.birthday)}
          loading={loading}
          register={validateBirthday(register)}
          validationText={errors.birthday && 'Введите корректную дату'}
        />
        <Controller
          name="city"
          control={control}
          defaultValue={formData.city ?? ''}
          rules={{
            required: 'Выберите город из списка',
            validate: (value) => {
              if (!value?.trim()) {
                return 'Выберите город из списка';
              }

              if (getValues('cityData')) {
                return true;
              }

              if (value === savedCity.city && !savedCity.cityData) {
                return true;
              }

              return 'Выберите город из списка';
            },
          }}
          render={({ field, fieldState }) => (
            <CityAutocomplete
              id="city-FormProfile"
              label="Город:"
              value={field.value ?? ''}
              cityData={cityData}
              onChange={(value, nextCityData) => {
                setValue('cityData', nextCityData, {
                  shouldDirty: true,
                  shouldValidate: false,
                });
                field.onChange(value);
                setCityData(nextCityData);
              }}
              onBlur={field.onBlur}
              loading={loading}
              validationText={fieldState.error?.message ?? ''}
            />
          )}
        />
        <Controller
          name="cityData"
          control={control}
          defaultValue={formData.cityData ?? undefined}
          render={() => <></>}
        />
        <BoxTextarea
          label="О себе:"
          id="bio-FormProfile"
          autoComplete="offered"
          type="text"
          defaultValue={formData.person.bio}
          loading={loading}
          register={{ ...register('bio') }}
          validationText={errors.bio ? errors.bio.message : ''}
        />
        <div className={styles.box__button}>
          <Button name="Сохранить" theme="green" loading={loading || isUploadingImages} />
        </div>
      </form>
    </Wrapper>
  );
}
