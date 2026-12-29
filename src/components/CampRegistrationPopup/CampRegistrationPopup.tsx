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
};

/**
 * Кнопка регистрации в шапке сбора с формой регистрации в попапе.
 */
export default function CampRegistrationPopup(props: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);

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
        className={styles.trigger}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        Регистрация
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
          <CampRegistrationPanel {...props} />
        </div>
      </dialog>
    </>
  );
}
