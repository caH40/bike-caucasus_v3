'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { updateCampLegalDocuments } from '@/actions/camps';
import AddRemoveSquareButtonGroup from '@/components/AddRemoveSquareButtonGroup/AddRemoveSquareButtonGroup';
import AddRemoveSquareButton from '@/components/UI/Buttons/AddRemoveSquareButton';
import BoxInput from '@/components/UI/BoxInput/BoxInput';
import BoxSelectNew from '@/components/UI/BoxSelect/BoxSelectNew';
import BoxTextarea from '@/components/UI/BoxTextarea/BoxTextarea';
import CheckboxRounded from '@/components/UI/CheckboxRounded/CheckboxRounded';
import {
  CAMP_LEGAL_DOCUMENT_LABELS,
  CAMP_LEGAL_DOCUMENT_TYPES,
} from '@/constants/camps';
import { lcSuffixCampModeration } from '@/constants/local-storage';
import { useFormDraft } from '@/hooks/useFormDraft';
import type { TCampLegalDocumentForm } from '@/types/camp-form';
import styles from './FormCampLegalDocuments.module.css';

type FormValues = {
  documents: TCampLegalDocumentForm[];
};

type Props = {
  urlSlug: string;
  initialDocuments: TCampLegalDocumentForm[];
};

const EMPTY_DOCUMENT: TCampLegalDocumentForm = {
  originalId: '',
  type: 'offer',
  title: '',
  url: '',
  description: '',
  version: '',
  isRequired: true,
};

const CAMP_LEGAL_DOCUMENT_OPTIONS = CAMP_LEGAL_DOCUMENT_TYPES.map(
  (value, index) => ({
    id: index + 1,
    name: value,
    translation: CAMP_LEGAL_DOCUMENT_LABELS[value],
  })
);

/**
 * Редактор правовых документов сбора.
 */
export default function FormCampLegalDocuments({
  urlSlug,
  initialDocuments,
}: Props) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const methods = useForm<FormValues>({
    defaultValues: { documents: initialDocuments },
    mode: 'all',
  });
  const {
    register,
    control,
    handleSubmit,
    trigger,
    reset,
    formState: { errors },
  } = methods;
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'documents',
  });
  const { clearDraft } = useFormDraft({
    key: `${lcSuffixCampModeration}edit-${urlSlug}-legal-documents`,
    form: methods,
  });

  useEffect(() => {
    void trigger();
  }, [trigger]);

  const onSubmit = handleSubmit(async ({ documents }) => {
    setIsBusy(true);

    try {
      const response = await updateCampLegalDocuments({ urlSlug, documents });

      if (!response.ok || !response.data) {
        toast.error(response.message);
        return;
      }

      reset({ documents: response.data });
      clearDraft();
      toast.success(response.message);
      router.refresh();
    } finally {
      setIsBusy(false);
    }
  });

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <div className={styles.header}>
        <h2 className={styles.title}>Правовые документы</h2>
        <span className={styles.count}>Документов: {fields.length}</span>
      </div>

      <p className={styles.help}>
        Укажите ссылки на оферту, правила, согласия и другие документы сбора.
      </p>

      {fields.length === 0 ? (
        <p className={styles.empty}>Правовые документы не добавлены.</p>
      ) : (
        <div className={styles.documents}>
          {fields.map((field, index) => (
            <div key={field.id} className={styles.document}>
              <input
                type="hidden"
                {...register(`documents.${index}.originalId`)}
              />

              <div className={styles.documentHeader}>
                <h3 className={styles.documentTitle}>Документ {index + 1}</h3>
                <AddRemoveSquareButtonGroup label="Удалить">
                  <AddRemoveSquareButton
                    action="delete"
                    alt="Удалить документ"
                    actionFunction={() => {
                      if (window.confirm('Удалить документ?')) {
                        remove(index);
                      }
                    }}
                  />
                </AddRemoveSquareButtonGroup>
              </div>

              <div className={styles.fields}>
                <BoxSelectNew
                  id={`document-${index}-type`}
                  label="Тип документа"
                  options={CAMP_LEGAL_DOCUMENT_OPTIONS}
                  register={register(`documents.${index}.type`)}
                  showEmptyOption={false}
                />

                <BoxInput
                  id={`document-${index}-version`}
                  label="Версия"
                  type="text"
                  autoComplete="off"
                  register={register(`documents.${index}.version`)}
                />

                <BoxInput
                  id={`document-${index}-title`}
                  label="Название"
                  type="text"
                  autoComplete="off"
                  register={register(`documents.${index}.title`, {
                    required: 'Укажите название документа.',
                  })}
                  validationText={errors.documents?.[index]?.title?.message ?? ''}
                />

                <div className={styles.fieldFull}>
                  <BoxInput
                    id={`document-${index}-url`}
                    label="Ссылка на документ"
                    type="text"
                    autoComplete="off"
                    register={register(`documents.${index}.url`, {
                      required: 'Укажите ссылку на документ.',
                    })}
                    validationText={errors.documents?.[index]?.url?.message ?? ''}
                  />
                </div>

                <div className={styles.fieldFull}>
                  <BoxTextarea
                    id={`document-${index}-description`}
                    label="Описание"
                    type="text"
                    autoComplete="off"
                    register={register(`documents.${index}.description`)}
                  />
                </div>

                <div className={styles.checkboxField}>
                  <Controller
                    control={control}
                    name={`documents.${index}.isRequired`}
                    render={({ field }) => (
                      <CheckboxRounded
                        id={`document-${index}-required`}
                        label="Обязательный документ"
                        value={field.value}
                        setValue={field.onChange}
                        functional={false}
                      />
                    )}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className={styles.actions}>
        <AddRemoveSquareButtonGroup label="Добавить документ">
          <AddRemoveSquareButton
            action="add"
            alt="Добавить документ"
            actionFunction={() => {
              append({ ...EMPTY_DOCUMENT });
              window.setTimeout(() => {
                void trigger();
              }, 0);
            }}
          />
        </AddRemoveSquareButtonGroup>
        <button type="submit" className={styles.submit} disabled={isBusy}>
          {isBusy ? 'Сохранение...' : 'Сохранить документы'}
        </button>
      </div>
    </form>
  );
}
