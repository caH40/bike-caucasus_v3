'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';

import Link from '@/components/RouteLoading/NavigationLink';
import type { TDtoCampParticipant } from '@/types/camp-registration';
import styles from './CampParticipants.module.css';

type Props = {
  participants: TDtoCampParticipant[];
};

function ParticipantsList({ participants }: Props) {
  if (participants.length === 0) {
    return <p className={styles.empty}>Пока нет зарегистрированных участников.</p>;
  }

  return (
    <ol className={styles.list}>
      {participants.map((participant) => {
        const content = (
          <>
            <span className={styles.avatar}>
              <Image
                src={participant.image}
                alt=""
                fill
                sizes="32px"
                className={styles.avatarImage}
              />
            </span>
            <span className={styles.name}>{participant.name}</span>
          </>
        );

        return (
          <li key={participant._id} className={styles.item}>
            {participant.profileId ? (
              <Link
                href={`/profile/${participant.profileId}`}
                className={styles.profileLink}
              >
                {content}
              </Link>
            ) : (
              <span className={styles.profileLink}>{content}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Публичный список зарегистрированных участников сбора.
 */
export default function CampParticipants({ participants }: Props) {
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
    <section className={styles.panel} aria-label="Зарегистрированные участники">
      <div className={styles.desktop}>
        <div className={styles.heading}>
          <h2 className={styles.title}>Зарегистрированные участники</h2>
          <span className={styles.count}>{participants.length}</span>
        </div>
        <ParticipantsList participants={participants} />
      </div>

      <button
        type="button"
        className={styles.mobileButton}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        <span>Зарегистрированные участники</span>
        <span className={styles.mobileCount}>{participants.length}</span>
      </button>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="camp-participants-dialog-title"
        onClose={() => setIsOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setIsOpen(false);
          }
        }}
      >
        <div className={styles.dialogContent}>
          <div className={styles.dialogHeader}>
            <h2 id="camp-participants-dialog-title" className={styles.dialogTitle}>
              Зарегистрированные участники
            </h2>
            <button
              type="button"
              className={styles.closeButton}
              aria-label="Закрыть окно"
              onClick={() => setIsOpen(false)}
            >
              ×
            </button>
          </div>
          <ParticipantsList participants={participants} />
        </div>
      </dialog>
    </section>
  );
}
