'use client';

import { useEffect, useRef, useState } from 'react';

import CampRegistrationPanel from '@/components/CampRegistrationPanel/CampRegistrationPanel';
import type {
  TCampRegistrationBlockReason,
  TCampRegistrationStatus,
} from '@/types/camp-registration';
import styles from './CampRegistrationPopup.module.css';

type Props = {
  urlSlug: string;
  isAuthenticated: boolean;
  initialStatus: TCampRegistrationStatus | null;
  initialParticipantsCount: number;
  blockReason: TCampRegistrationBlockReason;
  requiresApproval: boolean;
  maxParticipants: number | null;
  minParticipants: number | null;
};

function getTriggerLabel(
  status: TCampRegistrationStatus | null,
  blockReason: TCampRegistrationBlockReason
): string {
  if (status === 'registered') {
    return 'Вы зарегистрированы';
  }
  if (status === 'pending') {
    return 'Заявка на подтверждении';
  }
  if (status === 'rejected') {
    return 'Заявка отклонена';
  }

  switch (blockReason) {
    case 'disabled':
      return 'Регистрация закрыта';
    case 'deadline':
      return 'Регистрация завершена';
    case 'paid':
      return 'Онлайн-оплата недоступна';
    case 'full':
      return 'Мест нет';
    default:
      return 'Регистрация';
  }
}

/**
 * Кнопка регистрации в шапке сбора с формой регистрации в попапе.
 */
export default function CampRegistrationPopup(props: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<TCampRegistrationStatus | null>(
    props.initialStatus
  );
  const [participantsCount, setParticipantsCount] = useState(
    props.initialParticipantsCount
  );
  const effectiveBlockReason =
    props.blockReason === 'full' &&
    props.maxParticipants !== null &&
    participantsCount < props.maxParticipants
      ? null
      : props.blockReason;
  const triggerLabel = getTriggerLabel(status, effectiveBlockReason);
  const isStatusButton = triggerLabel !== 'Регистрация';

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        className={`${styles.trigger}${isStatusButton ? ` ${styles.triggerStatus}` : ''}`}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        {triggerLabel}
      </button>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-label="Регистрация на сбор"
        onClose={() => setIsOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setIsOpen(false);
          }
        }}
      >
        <div className={styles.dialogContent}>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Закрыть окно"
            onClick={() => setIsOpen(false)}
          >
            ×
          </button>
          <CampRegistrationPanel
            {...props}
            onStateChange={(state) => {
              setStatus(state.status);
              setParticipantsCount(state.participantsCount);
            }}
          />
        </div>
      </dialog>
    </>
  );
}
