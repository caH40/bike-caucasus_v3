import { Controller, useWatch } from 'react-hook-form';
import type { Control, FieldErrors, UseFormRegister, UseFormSetValue } from 'react-hook-form';

import { TFormResultRace, TOptions } from '@/types/index.interface';
import type { TCityData } from '@/types/city';
import { genderOptions } from '@/constants/other';
import BoxInput from '../../../BoxInput/BoxInput';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import BoxSelectNew from '@/components/UI/BoxSelect/BoxSelectNew';
import CityAutocomplete from '@/components/UI/CityAutocomplete/CityAutocomplete';
import styles from './BlockInputsRegisteredRider.module.css';

type Props = {
  register: UseFormRegister<TFormResultRace>;
  control: Control<TFormResultRace>;
  setValue: UseFormSetValue<TFormResultRace>;
  errors: FieldErrors<TFormResultRace>;
  startNumberRegisteredInRace: number;
  startNumberOptions: TOptions[];
  forCreate?: boolean;
};

/**
 * Форма для ввода времени с полями для каждой части времени (чч,мм,сс,млс).
 */
export default function BlockInputsRegisteredRider({
  register,
  control,
  setValue,
  errors,
  startNumberRegisteredInRace,
  startNumberOptions,
  forCreate,
}: Props) {
  const cityData = (useWatch({ control, name: 'rider.cityData' }) ?? null) as
    | TCityData
    | null;

  return (
    <div className={styles.wrapper}>
      <TitleAndLine hSize={3} title="Данные участника" />

      <div className={styles.wrapper__inputs}>
        <div className={styles.wrapper__hor}>
          <BoxInput
            label={'Фамилия:*'}
            id="riderLastName-BlockInputsRegisteredRider"
            autoComplete="off"
            type="text"
            defaultValue={''}
            register={register('rider.lastName', {
              required: 'заполните',
              minLength: { value: 2, message: '> 1' },
              maxLength: { value: 25, message: '< 25' },
            })}
            validationText={errors.rider?.lastName?.message}
            hasError={!!errors.rider?.lastName?.message}
            hideCheckmark={true}
          />

          <BoxInput
            label={'Имя:*'}
            id="riderFirstName-BlockInputsRegisteredRider"
            autoComplete="off"
            type="text"
            defaultValue={''}
            register={register('rider.firstName', {
              required: 'заполните',
              minLength: { value: 2, message: '> 1' },
              maxLength: { value: 20, message: '< 20' },
            })}
            validationText={errors.rider?.firstName?.message}
            hasError={!!errors.rider?.firstName?.message}
            hideCheckmark={true}
          />

          <BoxInput
            label={'Отчество:'}
            id="riderPatronymic-BlockInputsRegisteredRider"
            autoComplete="off"
            type="text"
            defaultValue={''}
            register={register('rider.patronymic', {})}
            hideCheckmark={true}
          />
        </div>

        {forCreate ? (
          <BoxSelectNew
            label="Выбор нового стартового номера:"
            id="newStartNumber"
            options={startNumberOptions}
            register={register('newStartNumber', {
              required: !!startNumberRegisteredInRace
                ? false
                : 'Это обязательное поле для заполнения',
            })}
            validationText={errors.newStartNumber?.message || ''}
          />
        ) : (
          <BoxSelectNew
            label="Выбор стартового номера:"
            id="riderRegisteredInRace-startNumber"
            options={startNumberOptions}
            register={register('riderRegisteredInRace.startNumber', {
              required: 'Это обязательное поле для заполнения',
            })}
            validationText={errors.riderRegisteredInRace?.startNumber?.message || ''}
          />
        )}

        <div className={styles.wrapper__hor}>
          <BoxSelectNew
            label="Пол:*"
            id="gender-BlockInputsRegisteredRider"
            defaultValue={'мужской'}
            options={genderOptions}
            register={register('rider.gender')}
            validationText={errors.rider?.gender?.message}
            hideCheckmark={true}
          />

          <BoxInput
            label="Год рождения:*"
            id="birthday-BlockInputsRegisteredRider"
            autoComplete="off"
            type="number"
            // loading={loading}
            register={register('rider.yearBirthday', {
              required: 'заполните',
              pattern: {
                value: /^([1-2][0-1,9][0-9][0-9])$/,
                message: 'YYYY',
              },
            })}
            validationText={errors.rider?.yearBirthday?.message}
            hasError={!!errors.rider?.yearBirthday?.message}
            hideCheckmark={true}
          />
        </div>
        <div className={styles.wrapper__hor}>
          <Controller
            name="rider.city"
            control={control}
            rules={{
              required: 'заполните',
              minLength: { value: 2, message: '> 1' },
              maxLength: { value: 30, message: '< 30' },
            }}
            render={({ field, fieldState }) => (
              <CityAutocomplete
                id="city-BlockInputsRegisteredRider"
                label="Город:*"
                value={field.value ?? ''}
                cityData={cityData}
                onChange={(value, nextCityData) => {
                  if (nextCityData) {
                    setValue('rider.cityData', nextCityData, {
                      shouldDirty: true,
                      shouldValidate: false,
                    });
                  } else if (!value.trim()) {
                    setValue('rider.cityData', null, {
                      shouldDirty: true,
                      shouldValidate: false,
                    });
                  }

                  field.onChange(value);
                }}
                onBlur={field.onBlur}
                validationText={fieldState.error?.message ?? ''}
              />
            )}
          />
          <Controller name="rider.cityData" control={control} render={() => <></>} />
          <BoxInput
            label="Команда:"
            id="team-BlockInputsRegisteredRider"
            autoComplete="offered"
            type="text"
            defaultValue={''}
            // loading={loading}
            register={register('rider.team', {
              minLength: { value: 2, message: '> 1' },
              maxLength: { value: 30, message: '< 30' },
            })}
            validationText={errors.rider?.team?.message}
            hasError={!!errors.rider?.team?.message}
            hideCheckmark={true}
          />
        </div>
      </div>
    </div>
  );
}
