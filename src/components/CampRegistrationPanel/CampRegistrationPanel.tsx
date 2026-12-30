'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import Link from '@/components/RouteLoading/NavigationLink';
import { cancelCampRegistration, registerForCamp } from '@/actions/camps';
import type {
  TCampRegistrationBlockReason,
  TCampRegistrationStatus,
} from '@/types/camp-registration';
import styles from './CampRegistrationPanel.module.css';

type Props = {
  urlSlug: string;
  isAuthenticated: boolean;
  initialStatus: TCampRegistrationStatus | null;
  initialParticipantsCount: number;
  blockReason: TCampRegistrationBlockReason;
  requiresApproval: boolean;
  maxParticipants: number | null;
  minParticipants: number | null;
  onStateChange?: (state: {
    status: TCampRegistrationStatus | null;
    participantsCount: number;
  }) => void;
};

const BLOCK_MESSAGES: Record<
  Exclude<TCampRegistrationBlockReason, null>,
  string
> = {
  disabled: 'Регистрация на этот сбор закрыта.',
  deadline: 'Срок регистрации на сбор истёк.',
  paid: 'Онлайн-оплата пока не подключена. Доступна регистрация только на бесплатные сборы.',
  full: 'Свободных мест на этот сбор больше нет.',
};

/**
 * Блок регистрации участника на публичной странице сбора.
 */
export default function CampRegistrationPanel({
  urlSlug,
  isAuthenticated,
  initialStatus,
  initialParticipantsCount,
  blockReason,
  requiresApproval,
  maxParticipants,
  minParticipants,
  onStateChange,
}: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<TCampRegistrationStatus | null>(
    initialStatus
  );
  const [participantsCount, setParticipantsCount] = useState(initialParticipantsCount);
  const [isBusy, setIsBusy] = useState(false);
  const effectiveBlockReason =
    blockReason === 'full' &&
    maxParticipants !== null &&
    participantsCount < maxParticipants
      ? null
      : blockReason;

  const register = async () => {
    setIsBusy(true);

    try {
      const response = await registerForCamp({ urlSlug });

      if (!response.ok || !response.data) {
        toast.error(response.message);
        return;
      }

      setStatus(response.data.status);
      setParticipantsCount(response.data.participantsCount);
      onStateChange?.({
        status: response.data.status,
        participantsCount: response.data.participantsCount,
      });
      toast.success(response.message);
      router.refresh();
    } finally {
      setIsBusy(false);
    }
  };

  const cancel = async () => {
    setIsBusy(true);

    try {
      const response = await cancelCampRegistration({ urlSlug });

      if (!response.ok || !response.data) {
        toast.error(response.message);
        return;
      }

      setStatus(response.data.status);
      setParticipantsCount(response.data.participantsCount);
      onStateChange?.({
        status: response.data.status,
        participantsCount: response.data.participantsCount,
      });
      toast.success(response.message);
      router.refresh();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className={styles.panel}>
      <div className={styles.info}>
        <h2 className={styles.title}>Регистрация на сбор</h2>
        <p className={styles.count}>
          Участников: {participantsCount}
          {maxParticipants !== null ? ` / ${maxParticipants}` : ''}
        </p>
        {minParticipants !== null && (
          <p
            className={
              participantsCount >= minParticipants ? styles.success : styles.note
            }
          >
            {participantsCount >= minParticipants
              ? 'Минимальное количество участников набрано.'
              : `До минимума не хватает участников: ${
                  minParticipants - participantsCount
                }.`}
          </p>
        )}
      </div>

      <div className={styles.actions}>
        {status === 'registered' && (
          <>
            <p className={styles.success}>Вы зарегистрированы на этот сбор.</p>
            <button
              type="button"
              className={styles.cancelButton}
              disabled={isBusy}
              onClick={cancel}
            >
              {isBusy ? 'Отмена...' : 'Отменить регистрацию'}
            </button>
          </>
        )}

        {status === 'pending' && (
          <>
            <p className={styles.note}>
              Заявка отправлена. Ожидайте подтверждения организатора.
            </p>
            <button
              type="button"
              className={styles.cancelButton}
              disabled={isBusy}
              onClick={cancel}
            >
              {isBusy ? 'Отмена...' : 'Отменить заявку'}
            </button>
          </>
        )}

        {status === 'rejected' && (
          <p className={styles.error}>Заявка на участие отклонена организатором.</p>
        )}

        {status !== 'registered' && status !== 'pending' && status !== 'rejected' && (
          <>
            {effectiveBlockReason ? (
              <p className={styles.note}>{BLOCK_MESSAGES[effectiveBlockReason]}</p>
            ) : !isAuthenticated ? (
              <>
                <p className={styles.note}>
                  Чтобы зарегистрироваться, войдите в аккаунт.
                </p>
                <Link
                  href={`/auth/login?callbackUrl=${encodeURIComponent(
                    `/camps/${urlSlug}`
                  )}`}
                  className={styles.button}
                >
                  Войти и зарегистрироваться
                </Link>
              </>
            ) : (
              <>
                {requiresApproval && (
                  <p className={styles.note}>
                    После регистрации заявку должен подтвердить организатор.
                  </p>
                )}
                <button
                  type="button"
                  className={styles.button}
                  disabled={isBusy}
                  onClick={register}
                >
                  {isBusy
                    ? 'Отправка...'
                    : status === 'canceled'
                      ? 'Зарегистрироваться снова'
                      : 'Зарегистрироваться'}
                </button>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
