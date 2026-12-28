'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFieldArray, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { updateCampLegalDocuments } from '@/actions/camps';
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
                <button
                  type="button"
                  className={styles.deleteButton}
                  onClick={() => remove(index)}
                >
                  Удалить
                </button>
              </div>

              <div className={styles.fields}>
                <div className={styles.field}>
                  <label htmlFor={`document-${index}-type`}>Тип документа</label>
                  <select id={`document-${index}-type`} {...register(`documents.${index}.type`)}>
                    {CAMP_LEGAL_DOCUMENT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {CAMP_LEGAL_DOCUMENT_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.field}>
                  <label htmlFor={`document-${index}-version`}>Версия</label>
                  <input
                    id={`document-${index}-version`}
                    type="text"
                    {...register(`documents.${index}.version`)}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor={`document-${index}-title`}>Название</label>
                  <input
                    id={`document-${index}-title`}
                    type="text"
                    {...register(`documents.${index}.title`, {
                      required: 'Укажите название документа.',
                    })}
                  />
                  {errors.documents?.[index]?.title?.message && (
                    <span className={styles.error}>
                      {errors.documents[index]?.title?.message}
                    </span>
                  )}
                </div>

                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label htmlFor={`document-${index}-url`}>Ссылка на документ</label>
                  <input
                    id={`document-${index}-url`}
                    type="text"
                    {...register(`documents.${index}.url`, {
                      required: 'Укажите ссылку на документ.',
                    })}
                  />
                  {errors.documents?.[index]?.url?.message && (
                    <span className={styles.error}>
                      {errors.documents[index]?.url?.message}
                    </span>
                  )}
                </div>

                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label htmlFor={`document-${index}-description`}>Описание</label>
                  <textarea
                    id={`document-${index}-description`}
                    rows={2}
                    {...register(`documents.${index}.description`)}
                  />
                </div>

                <div className={styles.checkboxField}>
                  <label>
                    <input
                      type="checkbox"
                      {...register(`documents.${index}.isRequired`)}
                    />
                    <span>Обязательный документ</span>
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.addButton}
          onClick={() => append({ ...EMPTY_DOCUMENT })}
        >
          Добавить документ
        </button>
        <button type="submit" className={styles.submit} disabled={isBusy}>
          {isBusy ? 'Сохранение...' : 'Сохранить документы'}
        </button>
      </div>
    </form>
  );
}
