'use client';

import { FormEvent, useState } from 'react';
import { toast } from 'sonner';

import Wrapper from '@/components/Wrapper/Wrapper';
import Button from '@/components/UI/Button/Button';
import BoxInputSimple from '@/components/UI/BoxInput/BoxInputSimple';
import {
  deleteOwnAccount,
  previewOwnAccountDeletion,
} from '@/actions/user-deletion';
import type { TUserDeletionPreview } from '@/types/user-deletion';
import styles from './DeleteUserAccount.module.css';

type Props = {
  username: string | null;
};

/**
 * Самостоятельное удаление профиля с подтверждением вводом собственного логина.
 */
export default function DeleteOwnAccount({ username }: Props) {
  const [preview, setPreview] = useState<TUserDeletionPreview | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');

  const loginForConfirmation = preview?.user.username ?? username;
  const isConfirmationMatch = Boolean(
    loginForConfirmation &&
      confirmation.trim().toLowerCase() === loginForConfirmation.toLowerCase()
  );

  const handlePreview = async () => {
    setIsChecking(true);
    setError('');

    try {
      const response = await previewOwnAccountDeletion();
      if (!response.ok || !response.data) {
        throw new Error(response.message);
      }

      setPreview(response.data);
      setConfirmation('');
    } catch (previewError) {
      const message =
        previewError instanceof Error
          ? previewError.message
          : 'Не удалось проверить последствия удаления.';
      setError(message);
      toast.error(message);
    } finally {
      setIsChecking(false);
    }
  };

  const handleDelete = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!preview?.canDelete || !isConfirmationMatch) {
      return;
    }

    setIsDeleting(true);
    setError('');

    try {
      const response = await deleteOwnAccount(confirmation.trim());
      if (!response.ok) {
        throw new Error(response.message);
      }

      toast.success(response.message);
      window.location.replace('/auth/login');
    } catch (deleteError) {
      const message =
        deleteError instanceof Error
          ? deleteError.message
          : 'Не удалось удалить профиль.';
      setError(message);
      toast.error(message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className={styles.dangerSection}>
      <Wrapper title="Удаление профиля">
        <div className={styles.wrapper}>
          <p className={styles.text}>
            Профиль будет обезличен: способы входа и сессии удаляются, имя заменится
            заглушкой, а публикации, результаты и финансовые записи останутся в истории
            без персональных данных. Действие необратимо.
          </p>

          <div className={styles.buttonsRight}>
            <Button
              name="Проверить последствия удаления"
              type="button"
              getClick={handlePreview}
              loading={isChecking}
              disabled={isDeleting || Boolean(preview)}
            />
          </div>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          {preview && (
            <>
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

              {preview.canDelete && loginForConfirmation && (
                <form className={styles.confirmBox} onSubmit={handleDelete}>
                  <h3 className={styles.confirmTitle}>Подтверждение удаления</h3>
                  <p className={styles.text}>
                    Для окончательного подтверждения введите свой логин:{' '}
                    <strong>{loginForConfirmation}</strong>.
                  </p>
                  <div className={styles.confirmField}>
                    <BoxInputSimple<string>
                      id="deleteAccountUsername"
                      name="deleteAccountUsername"
                      label="Логин:*"
                      type="text"
                      autoComplete="username"
                      value={confirmation}
                      handlerInput={(value) => {
                        setConfirmation(value);
                        setError('');
                      }}
                      validationText={
                        confirmation && !isConfirmationMatch
                          ? 'Логин не совпадает.'
                          : ''
                      }
                      showValidationText={Boolean(
                        confirmation && !isConfirmationMatch
                      )}
                      hideCheckmark={true}
                      disabled={isDeleting}
                    />
                  </div>
                  <div className={styles.buttonsRight}>
                    <Button
                      name="Удалить профиль безвозвратно"
                      type="submit"
                      theme="red"
                      loading={isDeleting}
                      disabled={!isConfirmationMatch || isChecking}
                    />
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </Wrapper>
    </div>
  );
}
