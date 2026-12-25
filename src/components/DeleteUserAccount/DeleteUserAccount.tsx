'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import Wrapper from '@/components/Wrapper/Wrapper';
import Button from '@/components/UI/Button/Button';
import { deleteUserAccount, previewUserDeletion } from '@/actions/user-deletion';
import type { TUserDeletionPreview } from '@/types/user-deletion';
import styles from './DeleteUserAccount.module.css';

type Props = {
  userId: number;
  userName: string;
};

/**
 * Проверка связанных данных и удаление учётной записи администратором.
 */
export default function DeleteUserAccount({ userId, userName }: Props) {
  const router = useRouter();
  const [preview, setPreview] = useState<TUserDeletionPreview | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');

  const handlePreview = async () => {
    setIsChecking(true);
    setError('');

    try {
      const response = await previewUserDeletion(userId);
      if (!response.ok || !response.data) {
        throw new Error(response.message);
      }

      setPreview(response.data);
    } catch (previewError) {
      const message =
        previewError instanceof Error
          ? previewError.message
          : 'Не удалось проверить связанные данные.';
      setError(message);
      toast.error(message);
    } finally {
      setIsChecking(false);
    }
  };

  const handleDelete = async () => {
    if (!preview?.canDelete) {
      return;
    }

    const confirmed = window.confirm(
      `Удалить учётную запись «${userName}»? Профиль будет обезличен, способы входа удалены, а исторические записи останутся с заглушками.`
    );
    if (!confirmed) {
      return;
    }

    setIsDeleting(true);
    setError('');

    try {
      const response = await deleteUserAccount(userId);
      if (!response.ok) {
        throw new Error(response.message);
      }

      toast.success(response.message);
      router.push('/admin/users');
      router.refresh();
    } catch (deleteError) {
      const message =
        deleteError instanceof Error
          ? deleteError.message
          : 'Не удалось удалить учётную запись.';
      setError(message);
      toast.error(message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className={styles.dangerSection}>
      <Wrapper title="Удаление учётной записи">
        <div className={styles.wrapper}>
        <p className={styles.text}>
          Сначала выполняется проверка всех сущностей, где пользователь оставил данные.
          Затем входы и сессии удаляются, персональные данные профиля и исторических
          снапшотов заменяются заглушками, а лайки и права модератора отзываются.
          Публикации, результаты, регистрации и финансовые записи не удаляются.
        </p>

        <Button
          name="Проверить связанные данные"
          type="button"
          getClick={handlePreview}
          loading={isChecking}
          disabled={isDeleting}
        />

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        {preview && (
          <div className={styles.preview}>
            <p className={styles.text}>
              Пользователь: <strong>{preview.user.name}</strong>, id {preview.user.id}.
              Проверено сущностей: {preview.dependencies.length}.
            </p>

            {preview.blockers.length > 0 && (
              <ul className={styles.blockers} role="alert">
                {preview.blockers.map((blocker) => (
                  <li key={blocker}>{blocker}</li>
                ))}
              </ul>
            )}

            <ul className={styles.dependencies}>
              {preview.dependencies.map((dependency) => (
                <li
                  key={dependency.key}
                  className={`${styles.dependency} ${
                    dependency.count === 0 ? styles.dependencyEmpty : ''
                  }`}
                >
                  <div className={styles.dependencyHeader}>
                    <span>{dependency.title}</span>
                    <strong>{dependency.count}</strong>
                  </div>
                  {dependency.count > 0 && (
                    <span className={styles.action}>{dependency.action}</span>
                  )}
                </li>
              ))}
            </ul>

            <Button
              name="Удалить аккаунт и обезличить данные"
              type="button"
              getClick={handleDelete}
              loading={isDeleting}
              disabled={!preview.canDelete || isChecking}
            />
          </div>
        )}
        </div>
      </Wrapper>
    </div>
  );
}
