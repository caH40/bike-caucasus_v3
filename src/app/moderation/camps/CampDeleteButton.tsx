'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { deleteCamp } from '@/actions/camps';
import { clearCampEditDrafts } from '@/libs/utils/camp-drafts';
import styles from './ModerationCamps.module.css';

type Props = {
  urlSlug: string;
  name: string;
};

/**
 * Кнопка удаления сбора организатора.
 */
export default function CampDeleteButton({ urlSlug, name }: Props) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (isDeleting) {
      return;
    }

    const confirmed = window.confirm(
      `Удалить сбор «${name}»? Все данные, включая регистрации и загруженные файлы, будут удалены без возможности восстановления.`
    );

    if (!confirmed) {
      toast.warning('Удаление сбора отменено.');
      return;
    }

    setIsDeleting(true);

    try {
      const response = await deleteCamp({ urlSlug });

      if (!response.ok) {
        throw new Error(response.message || 'Не удалось удалить сбор.');
      }

      clearCampEditDrafts(urlSlug);
      toast.success(response.message);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось удалить сбор.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <button
      type="button"
      className={styles.deleteButton}
      onClick={handleDelete}
      disabled={isDeleting}
    >
      {isDeleting ? 'Удаление…' : 'Удалить'}
    </button>
  );
}
