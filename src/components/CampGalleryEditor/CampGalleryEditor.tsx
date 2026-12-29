'use client';

import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import AddRemoveSquareButtonGroup from '@/components/AddRemoveSquareButtonGroup/AddRemoveSquareButtonGroup';
import AddRemoveSquareButton from '@/components/UI/Buttons/AddRemoveSquareButton';
import type { TCampGalleryItemForm } from '@/types/camp-form';
import styles from './CampGalleryEditor.module.css';

type Props = {
  id?: string;
  title?: string;
  items: TCampGalleryItemForm[];
  onChange: (items: TCampGalleryItemForm[]) => void;
  uploadImage: (file: File) => Promise<string>;
  isLoading: boolean;
};

const IMAGE_ACCEPT = '.jpg, .jpeg, .png, .webp';
const NO_IMAGE = '/images/icons/noimage.svg';

/**
 * Редактор галереи сбора с пакетной загрузкой изображений в облако.
 */
export default function CampGalleryEditor({
  id,
  title = 'Галерея',
  items,
  onChange,
  uploadImage,
  isLoading,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlsRef = useRef<Record<string, string>>({});
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [isUploading, setIsUploading] = useState(false);
  const busy = isLoading || isUploading;
  const hasUnuploaded = items.some((item) => !item.url && !item.ticket);
  const canAdd = !busy && !hasUnuploaded;

  useEffect(
    () => () => {
      Object.values(previewUrlsRef.current).forEach((url) => {
        URL.revokeObjectURL(url);
      });
    },
    []
  );

  const removeImage = (id: string) => {
    if (busy) {
      return;
    }

    if (!window.confirm('Удалить изображение?')) {
      return;
    }

    const previewUrl = previewUrlsRef.current[id];

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      const nextPreviews = { ...previewUrlsRef.current };
      delete nextPreviews[id];
      previewUrlsRef.current = nextPreviews;
      setPreviewUrls(nextPreviews);
    }

    onChange(items.filter((item) => item.id !== id));
  };

  const openFilePicker = () => {
    if (!canAdd) {
      return;
    }

    fileInputRef.current?.click();
  };

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';

    if (files.length === 0 || !canAdd) {
      return;
    }

    setIsUploading(true);

    try {
      const uploaded = (
        await Promise.all(
          files.map(async (file) => {
            try {
              return { file, ticket: await uploadImage(file) };
            } catch (error) {
              toast.error(
                error instanceof Error
                  ? error.message
                  : 'Не удалось загрузить изображение.'
              );
              return null;
            }
          })
        )
      ).filter((value): value is { file: File; ticket: string } => Boolean(value));

      if (uploaded.length === 0) {
        return;
      }

      const newItems: TCampGalleryItemForm[] = uploaded.map(({ file, ticket }) => {
        const id = crypto.randomUUID();
        previewUrlsRef.current = {
          ...previewUrlsRef.current,
          [id]: URL.createObjectURL(file),
        };

        return { id, url: '', ticket };
      });

      setPreviewUrls({ ...previewUrlsRef.current });
      onChange([...items, ...newItems]);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <section id={id} className={styles.wrapper}>
      <div className={styles.header}>
        <h2 className={styles.title}>{title}</h2>
        <span className={styles.count}>Изображений: {items.length}</span>
      </div>

      {items.length === 0 ? (
        <p className={styles.empty}>Изображения ещё не добавлены.</p>
      ) : (
        <div className={styles.list}>
          {items.map((item, index) => {
            const previewSrc = previewUrls[item.id] || item.url || NO_IMAGE;

            return (
              <div key={item.id} className={styles.item}>
                <p className={styles.photoTitle}>Фото {index + 1}</p>
                <div className={styles.preview}>
                  {/* Для новых файлов используется локальный blob-URL. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewSrc}
                    alt={`Фото ${index + 1}`}
                    className={styles.previewImage}
                  />
                </div>

                <div className={styles.removeControl}>
                  <AddRemoveSquareButtonGroup label="Удалить изображение">
                    <AddRemoveSquareButton
                      action="delete"
                      alt="Удалить изображение"
                      actionFunction={() => removeImage(item.id)}
                    />
                  </AddRemoveSquareButtonGroup>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isUploading && <p className={styles.status}>Загрузка изображений...</p>}

      {canAdd && (
        <div className={styles.addControl}>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={IMAGE_ACCEPT}
            className={styles.hiddenInput}
            onChange={handleFiles}
          />
          <AddRemoveSquareButtonGroup label="Добавить изображение">
            <AddRemoveSquareButton
              action="add"
              alt="Добавить изображение"
              actionFunction={openFilePicker}
            />
          </AddRemoveSquareButtonGroup>
        </div>
      )}
    </section>
  );
}
